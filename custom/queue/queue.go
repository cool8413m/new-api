package queue

import (
	"context"
	"errors"
	"fmt"
	"os"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/bytedance/gopkg/util/gopool"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

var (
	runnerActive atomic.Bool
	startOnce    sync.Once
	ownerID      = fmt.Sprintf("queue-%s-%d", common.NodeName, os.Getpid())
)

func Active() bool {
	return runnerActive.Load()
}

func Start() {
	startOnce.Do(func() {
		if !common.IsMasterNode {
			return
		}
		if err := ClearStaleLeases(common.GetTimestamp()); err != nil {
			common.SysError(common.LogText("custom queue lease cleanup failed: %v", err))
		}
		if !customsettings.GetBool(customsettings.QueueRunnerEnabled) {
			common.SysLog(common.LogText("custom queue runner disabled by configuration"))
			return
		}
		shards := ShardCount()
		runnerActive.Store(true)
		common.SysLog(common.LogText("custom queue runner started: shards=%d owner=%s", shards, ownerID))
		for shard := 0; shard < shards; shard++ {
			shardID := shard
			gopool.Go(func() {
				runShardLoop(shardID)
			})
		}
	})
}

func normalizeInt(value, minValue, maxValue, fallback int) int {
	if value < minValue || value > maxValue {
		return fallback
	}
	return value
}

func ShardCount() int {
	return normalizeInt(customsettings.GetInt(customsettings.QueueShards, 4), 1, 32, 4)
}

func runShardLoop(shardID int) {
	for {
		leaseSeconds := normalizeInt(customsettings.GetInt(customsettings.QueueLeaseSeconds, 300), 10, 86400, 300)
		acquired, err := acquireLease(shardID, ownerID, leaseSeconds)
		if err != nil {
			common.SysError(common.LogText("custom queue lease error: shard=%d err=%v", shardID, err))
		}
		if acquired {
			if shardID == 0 {
				service.SweepTimedOutTasksOnce(context.Background())
			}
			if err := runShardPass(context.Background(), shardID); err != nil {
				common.SysError(common.LogText("custom queue pass failed: shard=%d err=%v", shardID, err))
			}
		}
		interval := normalizeInt(customsettings.GetInt(customsettings.QueuePollIntervalSeconds, 15), 1, 3600, 15)
		time.Sleep(time.Duration(interval) * time.Second)
	}
}

func acquireLease(shardID int, owner string, ttlSeconds int) (bool, error) {
	if model.DB == nil {
		return false, fmt.Errorf("database unavailable")
	}
	now := common.GetTimestamp()
	until := now + int64(ttlSeconds)
	lease := customstore.CustomQueueLease{
		ShardID:     shardID,
		Owner:       owner,
		LockedUntil: until,
		UpdatedAt:   now,
	}
	result := model.DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&lease)
	if result.Error != nil {
		return false, result.Error
	}
	if result.RowsAffected > 0 {
		return true, nil
	}
	var existing customstore.CustomQueueLease
	if err := model.DB.Where("shard_id = ?", shardID).First(&existing).Error; err != nil {
		if err == gorm.ErrRecordNotFound {
			return false, nil
		}
		return false, err
	}
	if existing.LockedUntil >= now && existing.Owner != owner {
		return false, nil
	}
	update := model.DB.Model(&customstore.CustomQueueLease{}).
		Where("shard_id = ? AND (owner = ? OR locked_until < ?)", shardID, owner, now).
		Updates(map[string]any{
			"owner":        owner,
			"locked_until": until,
			"updated_at":   now,
		})
	if update.Error != nil {
		return false, update.Error
	}
	return update.RowsAffected > 0, nil
}

func refreshLease(shardID int, owner string, ttlSeconds int) {
	if model.DB == nil {
		return
	}
	now := common.GetTimestamp()
	_ = model.DB.Model(&customstore.CustomQueueLease{}).
		Where("shard_id = ? AND owner = ?", shardID, owner).
		Updates(map[string]any{
			"locked_until": now + int64(ttlSeconds),
			"updated_at":   now,
		}).Error
}

type priorityRuleCache struct {
	rules    []customstore.CustomQueuePriorityRule
	loadedAt time.Time
}

var (
	ruleMu    sync.RWMutex
	ruleCache priorityRuleCache
)

func loadPriorityRules() []customstore.CustomQueuePriorityRule {
	ruleMu.RLock()
	if ruleCache.rules != nil && time.Since(ruleCache.loadedAt) < 10*time.Second {
		out := append([]customstore.CustomQueuePriorityRule(nil), ruleCache.rules...)
		ruleMu.RUnlock()
		return out
	}
	ruleMu.RUnlock()
	ruleMu.Lock()
	defer ruleMu.Unlock()
	if ruleCache.rules != nil && time.Since(ruleCache.loadedAt) < 10*time.Second {
		return append([]customstore.CustomQueuePriorityRule(nil), ruleCache.rules...)
	}
	var rules []customstore.CustomQueuePriorityRule
	if model.DB != nil {
		_ = model.DB.Where("enabled = ?", true).Order("id ASC").Find(&rules).Error
	}
	ruleCache = priorityRuleCache{rules: rules, loadedAt: time.Now()}
	return append([]customstore.CustomQueuePriorityRule(nil), rules...)
}

func InvalidateRuleCache() {
	ruleMu.Lock()
	ruleCache = priorityRuleCache{}
	ruleMu.Unlock()
}

func matchRule(rule customstore.CustomQueuePriorityRule, task *model.Task, channelType int) bool {
	value := strings.TrimSpace(rule.MatchValue)
	switch strings.ToLower(strings.TrimSpace(rule.MatchType)) {
	case "", "default":
		return true
	case "platform":
		return value != "" && strings.EqualFold(value, string(task.Platform))
	case "channel_id":
		return value != "" && value == strconv.Itoa(task.ChannelId)
	case "channel_type":
		return value != "" && value == strconv.Itoa(channelType)
	case "model":
		modelName := task.Properties.OriginModelName
		if modelName == "" && task.PrivateData.BillingContext != nil {
			modelName = task.PrivateData.BillingContext.OriginModelName
		}
		return value != "" && strings.EqualFold(value, modelName)
	case "group":
		return value != "" && strings.EqualFold(value, task.Group)
	default:
		return false
	}
}

func ruleSpecificity(rule customstore.CustomQueuePriorityRule) int {
	switch strings.ToLower(strings.TrimSpace(rule.MatchType)) {
	case "channel_id":
		return 5
	case "platform":
		return 4
	case "channel_type":
		return 3
	case "model":
		return 3
	case "group":
		return 2
	default:
		return 1
	}
}

func effectivePriority(task *model.Task, state *customstore.CustomTaskQueueState, rules []customstore.CustomQueuePriorityRule, channelType int, now int64) int {
	if state != nil && state.ManualPriority != nil {
		return *state.ManualPriority
	}
	priority := customsettings.GetInt(customsettings.QueueDefaultPriority, 100)
	matched := false
	bestSpecificity := -1
	for _, rule := range rules {
		if !matchRule(rule, task, channelType) {
			continue
		}
		specificity := ruleSpecificity(rule)
		if !matched || rule.Priority > priority || (rule.Priority == priority && specificity > bestSpecificity) {
			priority = rule.Priority
			bestSpecificity = specificity
			matched = true
		}
	}
	aging := customsettings.GetInt(customsettings.QueueAgingIntervalSeconds, 300)
	if aging > 0 {
		waitStart := task.SubmitTime
		if waitStart <= 0 {
			waitStart = task.CreatedAt
		}
		if waitStart > 0 && now > waitStart {
			priority += int((now - waitStart) / int64(aging))
		}
	}
	if priority < 0 {
		priority = 0
	}
	if priority > 1000000 {
		priority = 1000000
	}
	return priority
}

func taskShard(taskID int64, shards int) int {
	if shards <= 1 {
		return 0
	}
	if taskID < 0 {
		taskID = -taskID
	}
	return int(taskID % int64(shards))
}

type taskCandidate struct {
	task       *model.Task
	state      *customstore.CustomTaskQueueState
	priority   int
	lastPolled int64
}

func runShardPass(ctx context.Context, shardID int) error {
	if model.DB == nil {
		return nil
	}
	shards := ShardCount()
	batchSize := normalizeInt(customsettings.GetInt(customsettings.QueueBatchSize, 100), 1, 1000, 100)
	now := time.Now().Unix()
	unfinishedStatuses := []string{string(model.TaskStatusSuccess), string(model.TaskStatusFailure)}

	var tasks []*model.Task
	if err := model.DB.
		Select("id", "created_at", "task_id", "platform", "channel_id", commonGroupColumn(), "status", "submit_time", "properties").
		Where("status NOT IN ?", unfinishedStatuses).
		Order("id ASC").
		Find(&tasks).Error; err != nil {
		return err
	}
	if len(tasks) == 0 {
		return nil
	}
	taskIDs := make([]string, 0, len(tasks))
	for _, task := range tasks {
		taskIDs = append(taskIDs, task.TaskID)
	}
	states := loadQueueStates(taskIDs)
	rules := loadPriorityRules()
	channelTypes := map[int]int{}
	candidates := make([]taskCandidate, 0, len(tasks))
	for _, task := range tasks {
		if taskShard(task.ID, shards) != shardID {
			continue
		}
		channelType := channelTypes[task.ChannelId]
		if channelType == 0 && task.ChannelId > 0 {
			if channel, err := model.CacheGetChannel(task.ChannelId); err == nil && channel != nil {
				channelType = channel.Type
				channelTypes[task.ChannelId] = channelType
			}
		}
		state := states[task.TaskID]
		priority := effectivePriority(task, state, rules, channelType, now)
		lastPolled := int64(0)
		if state != nil {
			lastPolled = state.LastPolledAt
		}
		candidates = append(candidates, taskCandidate{
			task:       task,
			state:      state,
			priority:   priority,
			lastPolled: lastPolled,
		})
	}
	if len(candidates) == 0 {
		return nil
	}
	sort.SliceStable(candidates, func(i, j int) bool {
		if candidates[i].priority != candidates[j].priority {
			return candidates[i].priority > candidates[j].priority
		}
		if candidates[i].lastPolled != candidates[j].lastPolled {
			return candidates[i].lastPolled < candidates[j].lastPolled
		}
		left, right := candidates[i].task.SubmitTime, candidates[j].task.SubmitTime
		if left == 0 {
			left = candidates[i].task.CreatedAt
		}
		if right == 0 {
			right = candidates[j].task.CreatedAt
		}
		if left != right {
			return left < right
		}
		return candidates[i].task.ID < candidates[j].task.ID
	})
	if len(candidates) > batchSize {
		candidates = candidates[:batchSize]
	}
	selectedIDs := make([]int64, 0, len(candidates))
	for _, candidate := range candidates {
		selectedIDs = append(selectedIDs, candidate.task.ID)
		markPolled(candidate)
	}
	var fullTasks []*model.Task
	if err := model.DB.Where("id IN ?", selectedIDs).Find(&fullTasks).Error; err != nil {
		return err
	}
	taskByID := make(map[int64]*model.Task, len(fullTasks))
	for _, task := range fullTasks {
		taskByID[task.ID] = task
	}
	byPlatform := make(map[constant.TaskPlatform][]*model.Task)
	for _, id := range selectedIDs {
		task := taskByID[id]
		if task == nil {
			continue
		}
		byPlatform[task.Platform] = append(byPlatform[task.Platform], task)
	}
	for platform, platformTasks := range byPlatform {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		taskChannelM := map[int][]string{}
		taskM := map[string]*model.Task{}
		for _, task := range platformTasks {
			upstreamID := task.GetUpstreamTaskID()
			if upstreamID == "" {
				continue
			}
			taskChannelM[task.ChannelId] = append(taskChannelM[task.ChannelId], upstreamID)
			taskM[upstreamID] = task
		}
		if len(taskChannelM) == 0 {
			continue
		}
		refreshLease(shardID, ownerID, normalizeInt(customsettings.GetInt(customsettings.QueueLeaseSeconds, 300), 10, 86400, 300))
		service.DispatchPlatformUpdate(ctx, platform, taskChannelM, taskM)
	}
	return nil
}

func commonGroupColumn() string {
	if common.UsingMainDatabase(common.DatabaseTypePostgreSQL) {
		return `"group"`
	}
	return "`group`"
}

func loadQueueStates(taskIDs []string) map[string]*customstore.CustomTaskQueueState {
	out := map[string]*customstore.CustomTaskQueueState{}
	if model.DB == nil || len(taskIDs) == 0 {
		return out
	}
	const chunkSize = 500
	for start := 0; start < len(taskIDs); start += chunkSize {
		end := min(start+chunkSize, len(taskIDs))
		var rows []customstore.CustomTaskQueueState
		if err := model.DB.Where("task_id IN ?", taskIDs[start:end]).Find(&rows).Error; err != nil {
			continue
		}
		for i := range rows {
			row := rows[i]
			out[row.TaskID] = &row
		}
	}
	return out
}

func markPolled(candidate taskCandidate) {
	if model.DB == nil || candidate.task == nil {
		return
	}
	now := common.GetTimestamp()
	if candidate.state == nil {
		state := customstore.CustomTaskQueueState{
			TaskID:       candidate.task.TaskID,
			Platform:     string(candidate.task.Platform),
			LastPolledAt: now,
			PollCount:    1,
			CreatedAt:    now,
			UpdatedAt:    now,
		}
		_ = model.DB.Create(&state).Error
		return
	}
	candidate.state.LastPolledAt = now
	candidate.state.PollCount++
	candidate.state.UpdatedAt = now
	_ = model.DB.Save(candidate.state).Error
}

func EffectivePriorityForTask(task *model.Task, state *customstore.CustomTaskQueueState) int {
	if task == nil {
		return customsettings.GetInt(customsettings.QueueDefaultPriority, 100)
	}
	channelType := 0
	if task.ChannelId > 0 {
		if channel, err := model.CacheGetChannel(task.ChannelId); err == nil && channel != nil {
			channelType = channel.Type
		}
	}
	return effectivePriority(task, state, loadPriorityRules(), channelType, time.Now().Unix())
}

func TaskQueueStateFor(taskID string) (*customstore.CustomTaskQueueState, error) {
	var state customstore.CustomTaskQueueState
	if model.DB == nil {
		return nil, fmt.Errorf("database unavailable")
	}
	err := model.DB.Where("task_id = ?", taskID).First(&state).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &state, nil
}

func SetManualPriority(taskID string, platform string, priority *int) error {
	if model.DB == nil {
		return fmt.Errorf("database unavailable")
	}
	if taskID == "" {
		return fmt.Errorf("task id is required")
	}
	if priority != nil && (*priority < 0 || *priority > 100000) {
		return fmt.Errorf("priority must be between 0 and 100000")
	}
	var state customstore.CustomTaskQueueState
	err := model.DB.Where("task_id = ?", taskID).First(&state).Error
	now := common.GetTimestamp()
	if errors.Is(err, gorm.ErrRecordNotFound) {
		state = customstore.CustomTaskQueueState{
			TaskID:         taskID,
			Platform:       platform,
			ManualPriority: priority,
			CreatedAt:      now,
			UpdatedAt:      now,
		}
		return model.DB.Create(&state).Error
	}
	if err != nil {
		return err
	}
	state.ManualPriority = priority
	state.UpdatedAt = now
	return model.DB.Save(&state).Error
}

func ActiveLeases(shards int, now int64) ([]customstore.CustomQueueLease, error) {
	leases := make([]customstore.CustomQueueLease, 0)
	if model.DB == nil {
		return leases, nil
	}
	err := model.DB.
		Where("shard_id >= 0 AND shard_id < ? AND locked_until >= ?", shards, now).
		Order("shard_id ASC").
		Find(&leases).Error
	return leases, err
}

func ClearStaleLeases(now int64) error {
	if model.DB == nil {
		return nil
	}
	shards := ShardCount()
	return model.DB.
		Where("locked_until < ? OR shard_id < 0 OR shard_id >= ?", now, shards).
		Delete(&customstore.CustomQueueLease{}).Error
}
