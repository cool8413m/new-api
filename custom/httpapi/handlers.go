package customhttp

import (
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	customerrornorm "github.com/QuantumNous/new-api/custom/errornorm"
	customrouting "github.com/QuantumNous/new-api/custom/routing"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type RuleInput struct {
	ID               int    `json:"id"`
	Name             string `json:"name"`
	Scope            string `json:"scope"`
	ScopeValue       string `json:"scope_value"`
	MatchType        string `json:"match_type"`
	MatchValue       string `json:"match_value"`
	TargetCode       string `json:"target_code"`
	TargetMessageKey string `json:"target_message_key"`
	Priority         int    `json:"priority"`
	Enabled          bool   `json:"enabled"`
}

func GetSettings(c *gin.Context) {
	common.ApiSuccess(c, gin.H{
		"entries": customsettings.All(),
	})
}

func UpdateSettings(c *gin.Context) {
	var body struct {
		Values map[string]string `json:"values"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		common.ApiErrorMsg(c, "invalid settings payload")
		return
	}
	if err := customsettings.Update(body.Values); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"entries": customsettings.All()})
}

func GetErrorCatalog(c *gin.Context) {
	catalog := customerrornorm.Catalog()
	out := make([]gin.H, 0, len(catalog))
	for _, item := range catalog {
		out = append(out, gin.H{
			"code":        item.Code,
			"category":    item.Category,
			"retryable":   item.Retryable,
			"http_status": item.HTTPStatus,
			"messages":    customerrornorm.Messages(item.Code),
		})
	}
	common.ApiSuccess(c, gin.H{"items": out})
}

func ListErrorRules(c *gin.Context) {
	rules := make([]customstore.CustomErrorRule, 0)
	query := model.DB.Order("priority ASC, id ASC")
	if scope := strings.TrimSpace(c.Query("scope")); scope != "" {
		query = query.Where("scope = ?", scope)
	}
	if err := query.Find(&rules).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": rules})
}

func SaveErrorRule(c *gin.Context) {
	var input RuleInput
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid error rule payload")
		return
	}
	rule, err := validateRule(input)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	now := common.GetTimestamp()
	if rule.ID > 0 {
		var existing customstore.CustomErrorRule
		if err := model.DB.First(&existing, rule.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				common.ApiErrorStatus(c, http.StatusNotFound, errors.New("error rule not found"), nil)
				return
			}
			common.ApiError(c, err)
			return
		}
		existing.Name = rule.Name
		existing.Scope = rule.Scope
		existing.ScopeValue = rule.ScopeValue
		existing.MatchType = rule.MatchType
		existing.MatchValue = rule.MatchValue
		existing.TargetCode = rule.TargetCode
		existing.TargetMessageKey = rule.TargetMessageKey
		existing.Priority = rule.Priority
		existing.Enabled = rule.Enabled
		existing.UpdatedAt = now
		if err := model.DB.Save(&existing).Error; err != nil {
			common.ApiError(c, err)
			return
		}
		customerrornorm.InvalidateRuleCache()
		common.ApiSuccess(c, existing)
		return
	}
	rule.CreatedAt = now
	rule.UpdatedAt = now
	if err := model.DB.Create(&rule).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	customerrornorm.InvalidateRuleCache()
	common.ApiSuccess(c, rule)
}

func DeleteErrorRule(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid rule id")
		return
	}
	if err := model.DB.Delete(&customstore.CustomErrorRule{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	customerrornorm.InvalidateRuleCache()
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func validateRule(input RuleInput) (customstore.CustomErrorRule, error) {
	name := strings.TrimSpace(input.Name)
	if len([]rune(name)) > 128 {
		return customstore.CustomErrorRule{}, errors.New("rule name is too long")
	}
	scope := strings.ToLower(strings.TrimSpace(input.Scope))
	if scope == "" {
		scope = "global"
	}
	switch scope {
	case "global", "channel_type", "channel", "plugin", "model":
	default:
		return customstore.CustomErrorRule{}, errors.New("unsupported rule scope")
	}
	scopeValue := strings.TrimSpace(input.ScopeValue)
	if scope != "global" && scopeValue == "" {
		return customstore.CustomErrorRule{}, errors.New("scope value is required")
	}
	if scope == "channel" || scope == "channel_type" {
		id, err := strconv.Atoi(scopeValue)
		if err != nil || id < 0 {
			return customstore.CustomErrorRule{}, errors.New("channel scope value must be a non-negative integer")
		}
	}
	if len([]rune(scopeValue)) > 128 {
		return customstore.CustomErrorRule{}, errors.New("scope value is too long")
	}
	matchType := strings.ToLower(strings.TrimSpace(input.MatchType))
	if matchType == "" {
		matchType = "keyword"
	}
	switch matchType {
	case "code", "status", "keyword", "regex":
	default:
		return customstore.CustomErrorRule{}, errors.New("unsupported match type")
	}
	matchValue := strings.TrimSpace(input.MatchValue)
	if matchValue == "" {
		return customstore.CustomErrorRule{}, errors.New("match value is required")
	}
	if matchType == "regex" {
		if _, err := regexp.Compile(matchValue); err != nil {
			return customstore.CustomErrorRule{}, errors.New("invalid regular expression")
		}
	}
	if matchType == "status" {
		for part := range strings.SplitSeq(matchValue, ",") {
			status, err := strconv.Atoi(strings.TrimSpace(part))
			if err != nil || status < 100 || status > 599 {
				return customstore.CustomErrorRule{}, errors.New("status match must be valid HTTP status codes")
			}
		}
	}
	target := strings.TrimSpace(input.TargetCode)
	if target == "" {
		return customstore.CustomErrorRule{}, errors.New("target error code is required")
	}
	if _, ok := customerrornorm.Definitions[target]; !ok {
		return customstore.CustomErrorRule{}, errors.New("target error code is not in the catalog")
	}
	priority := input.Priority
	if priority <= 0 {
		priority = 100
	}
	if priority > 10000 {
		priority = 10000
	}
	return customstore.CustomErrorRule{
		ID:               input.ID,
		Name:             name,
		Scope:            scope,
		ScopeValue:       scopeValue,
		MatchType:        matchType,
		MatchValue:       matchValue,
		TargetCode:       target,
		TargetMessageKey: strings.TrimSpace(input.TargetMessageKey),
		Priority:         priority,
		Enabled:          input.Enabled,
	}, nil
}

func PreviewErrorRule(c *gin.Context) {
	var body struct {
		Code        string `json:"code"`
		Message     string `json:"message"`
		Status      int    `json:"status"`
		ChannelID   int    `json:"channel_id"`
		ChannelType int    `json:"channel_type"`
		ChannelName string `json:"channel_name"`
		PluginKey   string `json:"plugin_key"`
		Model       string `json:"model"`
		Language    string `json:"language"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		common.ApiErrorMsg(c, "invalid preview payload")
		return
	}
	if body.Language == "" {
		body.Language = customerrornorm.RequestLanguage(c)
	}
	result := customerrornorm.Normalize(customerrornorm.Input{
		Code:        body.Code,
		Message:     body.Message,
		StatusCode:  body.Status,
		ChannelID:   body.ChannelID,
		ChannelType: body.ChannelType,
		ChannelName: body.ChannelName,
		PluginKey:   body.PluginKey,
		Model:       body.Model,
		Language:    body.Language,
	})
	common.ApiSuccess(c, result)
}

func ListTaskFailures(c *gin.Context) {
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
	query := model.DB.Model(&customstore.CustomTaskFailure{})
	if code := strings.TrimSpace(c.Query("code")); code != "" {
		query = query.Where("normalized_code = ?", code)
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	items := make([]customstore.CustomTaskFailure, 0)
	if err := query.Order("id DESC").Limit(limit).Offset(offset).Find(&items).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{
		"items":  items,
		"total":  total,
		"limit":  limit,
		"offset": offset,
	})
}

func GetFailureStats(c *gin.Context) {
	type row struct {
		NormalizedCode string `json:"normalized_code"`
		Count          int64  `json:"count"`
	}
	rows := make([]row, 0)
	if err := model.DB.Model(&customstore.CustomTaskFailure{}).
		Select("normalized_code, count(*) AS count").
		Group("normalized_code").
		Order("count DESC").
		Limit(50).
		Scan(&rows).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": rows})
}

func GetRoutingHealth(c *gin.Context) {
	common.ApiSuccess(c, gin.H{"items": customrouting.Snapshot()})
}
