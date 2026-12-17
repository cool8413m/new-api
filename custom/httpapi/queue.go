package customhttp

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	customqueue "github.com/QuantumNous/new-api/custom/queue"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type priorityRuleInput struct {
	ID         int    `json:"id"`
	Name       string `json:"name"`
	MatchType  string `json:"match_type"`
	MatchValue string `json:"match_value"`
	Priority   int    `json:"priority"`
	Enabled    bool   `json:"enabled"`
}

func GetQueueOverview(c *gin.Context) {
	overview := gin.H{
		"active":        customqueue.Active(),
		"shards":        customsettings.GetInt(customsettings.QueueShards, 4),
		"batch_size":    customsettings.GetInt(customsettings.QueueBatchSize, 100),
		"poll_seconds":  customsettings.GetInt(customsettings.QueuePollIntervalSeconds, 15),
		"default_prio":  customsettings.GetInt(customsettings.QueueDefaultPriority, 100),
		"aging_seconds": customsettings.GetInt(customsettings.QueueAgingIntervalSeconds, 300),
	}
	if model.DB != nil {
		unfinishedStatuses := []string{string(model.TaskStatusSuccess), string(model.TaskStatusFailure)}
		var unfinished int64
		_ = model.DB.Model(&model.Task{}).Where("status NOT IN ?", unfinishedStatuses).Count(&unfinished).Error
		overview["unfinished_tasks"] = unfinished
		var oldest int64
		_ = model.DB.Model(&model.Task{}).
			Where("status NOT IN ?", unfinishedStatuses).
			Select("COALESCE(MIN(submit_time), 0)").
			Scan(&oldest).Error
		age := int64(0)
		if oldest > 0 {
			age = time.Now().Unix() - oldest
			if age < 0 {
				age = 0
			}
		}
		overview["oldest_task_age_sec"] = age
		leases := make([]customstore.CustomQueueLease, 0)
		_ = model.DB.Order("shard_id ASC").Find(&leases).Error
		overview["leases"] = leases
		rules := make([]customstore.CustomQueuePriorityRule, 0)
		_ = model.DB.Order("priority DESC, id ASC").Find(&rules).Error
		overview["rules"] = rules
	}
	common.ApiSuccess(c, overview)
}

func ListQueuePriorityRules(c *gin.Context) {
	rules := make([]customstore.CustomQueuePriorityRule, 0)
	if err := model.DB.Order("priority DESC, id ASC").Find(&rules).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": rules})
}

func SaveQueuePriorityRule(c *gin.Context) {
	var input priorityRuleInput
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid queue priority rule payload")
		return
	}
	matchType := strings.ToLower(strings.TrimSpace(input.MatchType))
	if matchType == "" {
		matchType = "default"
	}
	switch matchType {
	case "default", "platform", "channel_id", "channel_type", "model", "group":
	default:
		common.ApiErrorMsg(c, "unsupported priority rule match type")
		return
	}
	matchValue := strings.TrimSpace(input.MatchValue)
	if matchType == "default" {
		matchValue = ""
	} else {
		if matchValue == "" {
			common.ApiErrorMsg(c, "priority rule match value is required")
			return
		}
		if matchType == "channel_id" || matchType == "channel_type" {
			id, err := strconv.Atoi(matchValue)
			if err != nil || id < 0 {
				common.ApiErrorMsg(c, "channel id/type must be a non-negative integer")
				return
			}
		}
	}
	if len([]rune(matchValue)) > 191 {
		common.ApiErrorMsg(c, "match value is too long")
		return
	}
	name := strings.TrimSpace(input.Name)
	if len([]rune(name)) > 128 {
		common.ApiErrorMsg(c, "rule name is too long")
		return
	}
	priority := input.Priority
	if priority < 0 {
		priority = 0
	}
	if priority > 100000 {
		priority = 100000
	}
	now := common.GetTimestamp()
	rule := customstore.CustomQueuePriorityRule{
		ID:         input.ID,
		Name:       name,
		MatchType:  matchType,
		MatchValue: matchValue,
		Priority:   priority,
		Enabled:    input.Enabled,
		UpdatedAt:  now,
	}
	if rule.ID > 0 {
		var existing customstore.CustomQueuePriorityRule
		if err := model.DB.First(&existing, rule.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				common.ApiErrorStatus(c, http.StatusNotFound, errors.New("priority rule not found"), nil)
				return
			}
			common.ApiError(c, err)
			return
		}
		rule.CreatedAt = existing.CreatedAt
		if err := model.DB.Save(&rule).Error; err != nil {
			common.ApiError(c, err)
			return
		}
	} else {
		rule.CreatedAt = now
		if err := model.DB.Create(&rule).Error; err != nil {
			common.ApiError(c, err)
			return
		}
	}
	customqueue.InvalidateRuleCache()
	common.ApiSuccess(c, rule)
}

func DeleteQueuePriorityRule(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid rule id")
		return
	}
	if err := model.DB.Delete(&customstore.CustomQueuePriorityRule{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	customqueue.InvalidateRuleCache()
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func ListQueueTasks(c *gin.Context) {
	limit := 50
	offset := 0
	if raw := c.Query("limit"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil {
			limit = min(max(parsed, 1), 200)
		}
	}
	if raw := c.Query("offset"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed >= 0 {
			offset = parsed
		}
	}
	unfinishedStatuses := []string{string(model.TaskStatusSuccess), string(model.TaskStatusFailure)}
	query := model.DB.Model(&model.Task{}).Where("status NOT IN ?", unfinishedStatuses)
	var total int64
	if err := query.Count(&total).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	var tasks []*model.Task
	if err := query.Select("id", "created_at", "task_id", "platform", "channel_id", common_GroupColumn(), "status", "submit_time", "properties").
		Order("id DESC").Limit(limit).Offset(offset).Find(&tasks).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	now := time.Now().Unix()
	items := make([]gin.H, 0, len(tasks))
	for _, task := range tasks {
		state, _ := customqueue.TaskQueueStateFor(task.TaskID)
		priority := customqueue.EffectivePriorityForTask(task, state)
		age := int64(0)
		waitStart := task.SubmitTime
		if waitStart <= 0 {
			waitStart = task.CreatedAt
		}
		if waitStart > 0 && now > waitStart {
			age = now - waitStart
		}
		item := gin.H{
			"task_id":         task.TaskID,
			"platform":        task.Platform,
			"channel_id":      task.ChannelId,
			"status":          task.Status,
			"model_name":      task.Properties.OriginModelName,
			"submit_time":     task.SubmitTime,
			"created_at":      task.CreatedAt,
			"age_seconds":     age,
			"priority":        priority,
			"last_polled_at":  0,
			"poll_count":      0,
			"manual_priority": nil,
		}
		if state != nil {
			item["last_polled_at"] = state.LastPolledAt
			item["poll_count"] = state.PollCount
			item["manual_priority"] = state.ManualPriority
		}
		items = append(items, item)
	}
	common.ApiSuccess(c, gin.H{"items": items, "total": total, "limit": limit, "offset": offset})
}

func common_GroupColumn() string {
	if common.UsingMainDatabase(common.DatabaseTypePostgreSQL) {
		return `"group"`
	}
	return "`group`"
}

func SetQueueTaskPriority(c *gin.Context) {
	taskID := strings.TrimSpace(c.Param("task_id"))
	if taskID == "" {
		common.ApiErrorMsg(c, "task id is required")
		return
	}
	var body struct {
		Priority *int `json:"priority"`
		Clear    bool `json:"clear"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		common.ApiErrorMsg(c, "invalid priority payload")
		return
	}
	var priority *int
	if !body.Clear && body.Priority != nil {
		priority = body.Priority
	}
	var task model.Task
	if err := model.DB.Where("task_id = ?", taskID).Order("id DESC").First(&task).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			common.ApiErrorStatus(c, http.StatusNotFound, errors.New("task not found"), nil)
			return
		}
		common.ApiError(c, err)
		return
	}
	if err := customqueue.SetManualPriority(taskID, string(task.Platform), priority); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"task_id": taskID, "manual_priority": priority})
}
