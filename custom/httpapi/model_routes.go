package customhttp

import (
	"errors"
	"fmt"
	"net/http"
	"sort"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type modelRouteBindingInput struct {
	ChannelID     int    `json:"channel_id"`
	UpstreamModel string `json:"upstream_model"`
}

type modelRouteRequest struct {
	Model    string                   `json:"model"`
	Bindings []modelRouteBindingInput `json:"bindings"`
}

type modelRouteChannel struct {
	ID                 int               `json:"id"`
	Name               string            `json:"name"`
	Type               int               `json:"type"`
	Status             int               `json:"status"`
	Group              string            `json:"group"`
	Priority           int64             `json:"priority"`
	Weight             int               `json:"weight"`
	Models             []string          `json:"models"`
	Mapping            map[string]string `json:"mapping"`
	Bound              bool              `json:"bound"`
	UpstreamModel      string            `json:"upstream_model"`
	SuggestedUpstreams []string          `json:"suggested_upstreams"`
}

func normalizeRouteModelName(raw string) string {
	return strings.TrimSpace(raw)
}

func validRouteModelName(name string) bool {
	return name != "" && len([]rune(name)) <= 255 && !strings.ContainsAny(name, ",\r\n")
}

func splitChannelModelNames(raw string) []string {
	seen := map[string]struct{}{}
	models := make([]string, 0)
	for _, part := range strings.Split(raw, ",") {
		name := strings.TrimSpace(part)
		if name == "" {
			continue
		}
		if _, exists := seen[name]; exists {
			continue
		}
		seen[name] = struct{}{}
		models = append(models, name)
	}
	return models
}

func channelContainsModel(models []string, name string) bool {
	for _, candidate := range models {
		if candidate == name {
			return true
		}
	}
	return false
}

func removeChannelModel(models []string, name string) []string {
	out := make([]string, 0, len(models))
	for _, candidate := range models {
		if candidate != name {
			out = append(out, candidate)
		}
	}
	return out
}

func parseChannelModelMapping(raw string) map[string]string {
	mapping := map[string]string{}
	if strings.TrimSpace(raw) == "" {
		return mapping
	}
	if err := common.UnmarshalJsonStr(raw, &mapping); err != nil {
		return map[string]string{}
	}
	return mapping
}

func encodeChannelModelMapping(mapping map[string]string) string {
	if len(mapping) == 0 {
		return ""
	}
	encoded, err := common.Marshal(mapping)
	if err != nil {
		return ""
	}
	return string(encoded)
}

func upstreamMatchScore(upstream, external string) int {
	upstream = strings.TrimSpace(upstream)
	external = strings.TrimSpace(external)
	if upstream == external {
		return 3
	}
	lowerUpstream := strings.ToLower(upstream)
	lowerExternal := strings.ToLower(external)
	if lowerUpstream == lowerExternal {
		return 2
	}
	if strings.HasSuffix(lowerUpstream, "/"+lowerExternal) ||
		strings.HasSuffix(lowerUpstream, ":"+lowerExternal) {
		return 1
	}
	return 0
}

func suggestedUpstreamModels(models []string, mapping map[string]string, external string) []string {
	seen := map[string]struct{}{}
	candidates := make([]string, 0, len(models)+len(mapping))
	add := func(value string) {
		value = strings.TrimSpace(value)
		if value == "" {
			return
		}
		if _, exists := seen[value]; exists {
			return
		}
		seen[value] = struct{}{}
		candidates = append(candidates, value)
	}
	for _, name := range models {
		add(name)
	}
	for _, name := range mapping {
		add(name)
	}
	sort.SliceStable(candidates, func(i, j int) bool {
		left := upstreamMatchScore(candidates[i], external)
		right := upstreamMatchScore(candidates[j], external)
		if left != right {
			return left > right
		}
		if left > 0 {
			return len(candidates[i]) < len(candidates[j])
		}
		return false
	})
	suggestions := make([]string, 0)
	for _, name := range candidates {
		if upstreamMatchScore(name, external) > 0 {
			suggestions = append(suggestions, name)
		}
	}
	return suggestions
}

func buildModelRouteChannel(channel *model.Channel, external string) modelRouteChannel {
	models := splitChannelModelNames(channel.Models)
	mapping := parseChannelModelMapping(channel.GetModelMapping())
	upstream := strings.TrimSpace(mapping[external])
	bound := upstream != ""
	if !bound && channelContainsModel(models, external) {
		bound = true
		upstream = external
	}
	return modelRouteChannel{
		ID:                 channel.Id,
		Name:               channel.Name,
		Type:               channel.Type,
		Status:             channel.Status,
		Group:              channel.Group,
		Priority:           channel.GetPriority(),
		Weight:             channel.GetWeight(),
		Models:             models,
		Mapping:            mapping,
		Bound:              bound,
		UpstreamModel:      upstream,
		SuggestedUpstreams: suggestedUpstreamModels(models, mapping, external),
	}
}

func loadModelRouteChannels(external string) ([]modelRouteChannel, error) {
	var channels []*model.Channel
	if err := model.DB.
		Select("id", "name", "type", "status", "group", "priority", "weight", "models", "model_mapping").
		Order("id ASC").
		Find(&channels).Error; err != nil {
		return nil, err
	}
	items := make([]modelRouteChannel, 0, len(channels))
	for _, channel := range channels {
		items = append(items, buildModelRouteChannel(channel, external))
	}
	return items, nil
}

func GetModelRoute(c *gin.Context) {
	external := normalizeRouteModelName(c.Query("model"))
	if !validRouteModelName(external) {
		common.ApiErrorMsg(c, "invalid model name")
		return
	}
	channels, err := loadModelRouteChannels(external)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{
		"model":    external,
		"channels": channels,
	})
}

func syncModelRoutes(tx *gorm.DB, external string, bindings map[int]string) error {
	var channels []*model.Channel
	if err := tx.
		Select("id", "name", "type", "status", "group", "priority", "weight", "models", "model_mapping", "tag").
		Order("id ASC").
		Find(&channels).Error; err != nil {
		return err
	}
	existing := make(map[int]struct{}, len(channels))
	for _, channel := range channels {
		existing[channel.Id] = struct{}{}
	}
	for channelID := range bindings {
		if _, ok := existing[channelID]; !ok {
			return fmt.Errorf("channel %d not found", channelID)
		}
	}
	for _, channel := range channels {
		models := splitChannelModelNames(channel.Models)
		mapping := parseChannelModelMapping(channel.GetModelMapping())
		modified := false
		upstream, selected := bindings[channel.Id]
		if selected {
			if !channelContainsModel(models, external) {
				models = append(models, external)
				modified = true
			}
			current, hadMapping := mapping[external]
			if upstream == external {
				if hadMapping {
					delete(mapping, external)
					modified = true
				}
			} else if !hadMapping || current != upstream {
				mapping[external] = upstream
				modified = true
			}
		} else {
			if channelContainsModel(models, external) {
				models = removeChannelModel(models, external)
				modified = true
			}
			if _, hadMapping := mapping[external]; hadMapping {
				delete(mapping, external)
				modified = true
			}
		}
		if !modified {
			continue
		}
		nextModels := strings.Join(models, ",")
		nextMapping := encodeChannelModelMapping(mapping)
		if err := tx.Model(&model.Channel{}).
			Where("id = ?", channel.Id).
			Updates(map[string]any{
				"models":        nextModels,
				"model_mapping": nextMapping,
			}).Error; err != nil {
			return err
		}
		channel.Models = nextModels
		channel.ModelMapping = &nextMapping
		if err := channel.UpdateAbilities(tx); err != nil {
			return err
		}
	}
	return nil
}

func SaveModelRoute(c *gin.Context) {
	var input modelRouteRequest
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid model route payload")
		return
	}
	external := normalizeRouteModelName(input.Model)
	if !validRouteModelName(external) {
		common.ApiErrorMsg(c, "invalid model name")
		return
	}
	bindings := make(map[int]string, len(input.Bindings))
	for _, binding := range input.Bindings {
		if binding.ChannelID <= 0 {
			common.ApiErrorMsg(c, "channel_id must be a positive integer")
			return
		}
		upstream := normalizeRouteModelName(binding.UpstreamModel)
		if !validRouteModelName(upstream) {
			common.ApiErrorMsg(c, "invalid upstream model name")
			return
		}
		if _, exists := bindings[binding.ChannelID]; exists {
			common.ApiErrorMsg(c, "duplicate channel_id in bindings")
			return
		}
		bindings[binding.ChannelID] = upstream
	}
	if err := model.DB.Transaction(func(tx *gorm.DB) error {
		return syncModelRoutes(tx, external, bindings)
	}); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			common.ApiErrorStatus(c, http.StatusNotFound, err, nil)
			return
		}
		common.ApiError(c, err)
		return
	}
	model.InitChannelCache()
	model.BumpSyncTopic(model.SyncTopicChannels)
	channels, err := loadModelRouteChannels(external)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{
		"model":    external,
		"channels": channels,
	})
}
