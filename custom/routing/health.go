package routing

import (
	"encoding/json"
	"strconv"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

const (
	keyAttemptedChannels = "custom_routing_attempted_channels"
	redisKeyPrefix       = "custom:channel_health:"
)

type HealthState struct {
	ChannelID           int   `json:"channel_id"`
	ConsecutiveFailures int   `json:"consecutive_failures"`
	CooldownUntilUnix   int64 `json:"cooldown_until"`
	LastFailureAtUnix   int64 `json:"last_failure_at"`
	LastSuccessAtUnix   int64 `json:"last_success_at"`
	LastHTTPStatus      int   `json:"last_http_status,omitempty"`
}

var (
	healthMu sync.RWMutex
	health   = map[int]*HealthState{}
)

func loadHealth(channelID int) *HealthState {
	now := time.Now().Unix()
	if common.RedisEnabled && common.RDB != nil {
		if raw, err := common.RedisGet(redisKeyPrefix + strconv.Itoa(channelID)); err == nil && raw != "" {
			var state HealthState
			if json.Unmarshal([]byte(raw), &state) == nil {
				state.ChannelID = channelID
				if state.CooldownUntilUnix > 0 && state.CooldownUntilUnix <= now {
					state.CooldownUntilUnix = 0
				}
				return &state
			}
		}
	}
	healthMu.RLock()
	defer healthMu.RUnlock()
	if state, ok := health[channelID]; ok {
		copy := *state
		if copy.CooldownUntilUnix > 0 && copy.CooldownUntilUnix <= now {
			copy.CooldownUntilUnix = 0
		}
		return &copy
	}
	return nil
}

func saveHealth(state *HealthState) {
	if state == nil {
		return
	}
	healthMu.Lock()
	copy := *state
	health[state.ChannelID] = &copy
	healthMu.Unlock()
	if common.RedisEnabled && common.RDB != nil {
		if raw, err := json.Marshal(state); err == nil {
			ttl := time.Duration(max(customsettings.GetInt(customsettings.RoutingCooldownSeconds, 30), 1)+60) * time.Second
			_ = common.RedisSet(redisKeyPrefix+strconv.Itoa(state.ChannelID), string(raw), ttl)
		}
	}
}

func IsHealthy(channel *model.Channel) bool {
	if channel == nil {
		return false
	}
	if !customsettings.GetBool(customsettings.RoutingHealthEnabled) {
		return true
	}
	state := loadHealth(channel.Id)
	if state == nil {
		return true
	}
	return state.CooldownUntilUnix <= time.Now().Unix()
}

func RecordSuccess(channelID int) {
	if channelID <= 0 || !customsettings.GetBool(customsettings.RoutingHealthEnabled) {
		return
	}
	state := &HealthState{
		ChannelID:         channelID,
		LastSuccessAtUnix: time.Now().Unix(),
	}
	saveHealth(state)
	if common.RedisEnabled && common.RDB != nil {
		// The zero-failure state is not needed; delete keeps Redis small.
		_ = common.RedisDel(redisKeyPrefix + strconv.Itoa(channelID))
	}
}

func RecordFailure(channelID int, statusCode int) {
	if channelID <= 0 || !customsettings.GetBool(customsettings.RoutingHealthEnabled) {
		return
	}
	now := time.Now()
	state := loadHealth(channelID)
	if state == nil {
		state = &HealthState{ChannelID: channelID}
	}
	state.ConsecutiveFailures++
	state.LastFailureAtUnix = now.Unix()
	state.LastHTTPStatus = statusCode
	threshold := customsettings.GetInt(customsettings.RoutingFailureThreshold, 3)
	if threshold < 1 {
		threshold = 1
	}
	if state.ConsecutiveFailures >= threshold {
		cooldown := customsettings.GetInt(customsettings.RoutingCooldownSeconds, 30)
		if cooldown < 1 {
			cooldown = 1
		}
		state.CooldownUntilUnix = now.Add(time.Duration(cooldown) * time.Second).Unix()
	}
	saveHealth(state)
}

func Snapshot() []HealthState {
	now := time.Now().Unix()
	ids := make(map[int]struct{})
	healthMu.RLock()
	for id := range health {
		ids[id] = struct{}{}
	}
	healthMu.RUnlock()
	out := make([]HealthState, 0, len(ids))
	for id := range ids {
		if state := loadHealth(id); state != nil {
			if state.CooldownUntilUnix <= now {
				state.CooldownUntilUnix = 0
			}
			out = append(out, *state)
		}
	}
	return out
}

// ApplySelectionFilters adds an exclusion filter containing channels that
// already failed in the current request and channels currently in health
// cooldown. The exclusion filter falls back to the previous candidate list when
// every candidate is excluded, so a single-channel deployment still keeps its
// normal retry behavior.
func ApplySelectionFilters(c *gin.Context) {
	if c == nil {
		return
	}
	if !customsettings.GetBool(customsettings.RoutingExcludeTried) {
		return
	}
	excluded := make([]int, 0, 4)
	if value, ok := c.Get(keyAttemptedChannels); ok {
		if ids, ok := value.([]int); ok {
			excluded = append(excluded, ids...)
		}
	}
	for _, raw := range c.GetStringSlice("use_channel") {
		if id, err := strconv.Atoi(raw); err == nil && id > 0 {
			excluded = append(excluded, id)
		}
	}
	if len(excluded) == 0 {
		return
	}
	constraints := getConstraints(c)
	if constraints == nil {
		return
	}
	for i := range constraints.Filters {
		if constraints.Filters[i].Kind == dto.FilterExcludedChannel {
			constraints.Filters[i].ExcludedChannelIDs = append([]int(nil), excluded...)
			return
		}
	}
	constraints.AddFilter(dto.ChannelFilter{
		Kind:               dto.FilterExcludedChannel,
		ExcludedChannelIDs: append([]int(nil), excluded...),
	})
}

func getConstraints(c *gin.Context) *dto.ChannelConstraints {
	if value, ok := common.GetContextKeyType[*dto.ChannelConstraints](c, constant.ContextKeyChannelConstraints); ok && value != nil {
		return value
	}
	constraints := &dto.ChannelConstraints{}
	common.SetContextKey(c, constant.ContextKeyChannelConstraints, constraints)
	return constraints
}

func RecordAttempt(c *gin.Context, channelID int) {
	if c == nil || channelID <= 0 {
		return
	}
	existing, _ := c.Get(keyAttemptedChannels)
	ids, _ := existing.([]int)
	for _, id := range ids {
		if id == channelID {
			return
		}
	}
	c.Set(keyAttemptedChannels, append(ids, channelID))
}
