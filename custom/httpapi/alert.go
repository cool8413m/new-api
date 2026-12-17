package customhttp

import (
	"errors"
	"math"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	customalert "github.com/QuantumNous/new-api/custom/alert"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func GetAlertCatalog(c *gin.Context) {
	common.ApiSuccess(c, gin.H{
		"metrics":    customalert.MetricCatalog(),
		"operators":  []string{"gt", "gte", "lt", "lte", "eq", "ne"},
		"severities": []string{"info", "warning", "critical"},
	})
}

type alertRuleInput struct {
	ID              int     `json:"id"`
	Name            string  `json:"name"`
	Metric          string  `json:"metric"`
	Operator        string  `json:"operator"`
	Threshold       float64 `json:"threshold"`
	WindowSeconds   int     `json:"window_seconds"`
	DurationSeconds int     `json:"duration_seconds"`
	Severity        string  `json:"severity"`
	Enabled         bool    `json:"enabled"`
}

func ListAlertRules(c *gin.Context) {
	rules := make([]customstore.CustomAlertRule, 0)
	if err := model.DB.Order("id ASC").Find(&rules).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": rules})
}

func SaveAlertRule(c *gin.Context) {
	var input alertRuleInput
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid alert rule payload")
		return
	}
	name := strings.TrimSpace(input.Name)
	if name == "" || len([]rune(name)) > 128 {
		common.ApiErrorMsg(c, "alert rule name is required and must be <= 128 characters")
		return
	}
	metric := strings.TrimSpace(input.Metric)
	if !customalert.SupportedMetrics()[metric] {
		common.ApiErrorMsg(c, "unsupported alert metric")
		return
	}
	operator := strings.ToLower(strings.TrimSpace(input.Operator))
	switch operator {
	case "gt", "gte", "lt", "lte", "eq", "ne":
	default:
		common.ApiErrorMsg(c, "unsupported alert operator")
		return
	}
	if math.IsNaN(input.Threshold) || math.IsInf(input.Threshold, 0) {
		common.ApiErrorMsg(c, "threshold must be a finite number")
		return
	}
	severity := strings.ToLower(strings.TrimSpace(input.Severity))
	if severity == "" {
		severity = "warning"
	}
	switch severity {
	case "info", "warning", "critical":
	default:
		common.ApiErrorMsg(c, "unsupported alert severity")
		return
	}
	if input.DurationSeconds < 0 || input.DurationSeconds > 86400 {
		common.ApiErrorMsg(c, "duration seconds must be between 0 and 86400")
		return
	}
	if input.WindowSeconds < 0 || input.WindowSeconds > 604800 {
		common.ApiErrorMsg(c, "window seconds must be between 0 and 604800")
		return
	}
	now := common.GetTimestamp()
	if input.ID > 0 {
		var existing customstore.CustomAlertRule
		if err := model.DB.First(&existing, input.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				common.ApiErrorStatus(c, http.StatusNotFound, errors.New("alert rule not found"), nil)
				return
			}
			common.ApiError(c, err)
			return
		}
		pending := existing.PendingSince
		if existing.Metric != metric || existing.Operator != operator || existing.Threshold != input.Threshold {
			pending = 0
		}
		existing.Name = name
		existing.Metric = metric
		existing.Operator = operator
		existing.Threshold = input.Threshold
		existing.WindowSeconds = input.WindowSeconds
		existing.DurationSeconds = input.DurationSeconds
		existing.Severity = severity
		existing.Enabled = input.Enabled
		existing.PendingSince = pending
		existing.UpdatedAt = now
		if err := model.DB.Save(&existing).Error; err != nil {
			common.ApiError(c, err)
			return
		}
		common.ApiSuccess(c, existing)
		return
	}
	rule := customstore.CustomAlertRule{
		Name:            name,
		Metric:          metric,
		Operator:        operator,
		Threshold:       input.Threshold,
		WindowSeconds:   input.WindowSeconds,
		DurationSeconds: input.DurationSeconds,
		Severity:        severity,
		Enabled:         input.Enabled,
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	if err := model.DB.Create(&rule).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, rule)
}

func DeleteAlertRule(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid alert rule id")
		return
	}
	now := common.GetTimestamp()
	_ = model.DB.Model(&customstore.CustomAlertEvent{}).
		Where("rule_id = ? AND status = ?", id, "firing").
		Updates(map[string]any{"status": "resolved", "resolved_at": now, "updated_at": now, "message": "Rule deleted"}).Error
	if err := model.DB.Delete(&customstore.CustomAlertRule{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func SilenceAlertRule(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid alert rule id")
		return
	}
	var body struct {
		Minutes int `json:"minutes"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		common.ApiErrorMsg(c, "invalid silence payload")
		return
	}
	if body.Minutes < 0 || body.Minutes > 43200 {
		common.ApiErrorMsg(c, "silence minutes must be between 0 and 43200")
		return
	}
	var rule customstore.CustomAlertRule
	if err := model.DB.First(&rule, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	now := common.GetTimestamp()
	until := int64(0)
	if body.Minutes > 0 {
		until = now + int64(body.Minutes)*60
	}
	rule.SilenceUntil = until
	rule.UpdatedAt = now
	if err := model.DB.Save(&rule).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, rule)
}

func ListAlertEvents(c *gin.Context) {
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
	query := model.DB.Model(&customstore.CustomAlertEvent{})
	if status := strings.TrimSpace(c.Query("status")); status == "firing" || status == "resolved" {
		query = query.Where("status = ?", status)
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	events := make([]customstore.CustomAlertEvent, 0)
	if err := query.Order("id DESC").Limit(limit).Offset(offset).Find(&events).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": events, "total": total, "limit": limit, "offset": offset})
}

func AckAlertEvent(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid alert event id")
		return
	}
	now := common.GetTimestamp()
	updates := map[string]any{
		"acked_at":   now,
		"acked_by":   c.GetInt("id"),
		"updated_at": now,
	}
	result := model.DB.Model(&customstore.CustomAlertEvent{}).Where("id = ?", id).Updates(updates)
	if result.Error != nil {
		common.ApiError(c, result.Error)
		return
	}
	if result.RowsAffected == 0 {
		common.ApiErrorStatus(c, http.StatusNotFound, errors.New("alert event not found"), nil)
		return
	}
	common.ApiSuccess(c, gin.H{"acked": id})
}

func GetAlertOverview(c *gin.Context) {
	overview := gin.H{
		"active_total": int64(0),
		"critical":     int64(0),
		"warning":      int64(0),
		"info":         int64(0),
		"rules":        int64(0),
		"channels":     int64(0),
	}
	if model.DB != nil {
		var active int64
		_ = model.DB.Model(&customstore.CustomAlertEvent{}).Where("status = ?", "firing").Count(&active).Error
		overview["active_total"] = active
		for _, severity := range []string{"critical", "warning", "info"} {
			var count int64
			_ = model.DB.Model(&customstore.CustomAlertEvent{}).Where("status = ? AND severity = ?", "firing", severity).Count(&count).Error
			overview[severity] = count
		}
		var rules int64
		_ = model.DB.Model(&customstore.CustomAlertRule{}).Count(&rules).Error
		overview["rules"] = rules
		var channels int64
		_ = model.DB.Model(&customstore.CustomAlertChannel{}).Where("enabled = ?", true).Count(&channels).Error
		overview["channels"] = channels
	}
	common.ApiSuccess(c, overview)
}

type alertChannelInput struct {
	ID             int    `json:"id"`
	Name           string `json:"name"`
	Type           string `json:"type"`
	Enabled        bool   `json:"enabled"`
	Email          string `json:"email"`
	WebhookURL     string `json:"webhook_url"`
	WebhookSecret  string `json:"webhook_secret"`
	BarkURL        string `json:"bark_url"`
	GotifyURL      string `json:"gotify_url"`
	GotifyToken    string `json:"gotify_token"`
	GotifyPriority int    `json:"gotify_priority"`
}

func sanitizedAlertChannel(channel customstore.CustomAlertChannel) gin.H {
	return gin.H{
		"id":                 channel.ID,
		"name":               channel.Name,
		"type":               channel.Type,
		"enabled":            channel.Enabled,
		"email":              channel.Email,
		"webhook_url":        channel.WebhookURL,
		"bark_url":           channel.BarkURL,
		"gotify_url":         channel.GotifyURL,
		"gotify_priority":    channel.GotifyPriority,
		"has_webhook_secret": channel.WebhookSecret != "",
		"has_gotify_token":   channel.GotifyToken != "",
		"created_at":         channel.CreatedAt,
		"updated_at":         channel.UpdatedAt,
	}
}

func ListAlertChannels(c *gin.Context) {
	var channels []customstore.CustomAlertChannel
	if err := model.DB.Order("id ASC").Find(&channels).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	items := make([]gin.H, 0, len(channels))
	for _, channel := range channels {
		items = append(items, sanitizedAlertChannel(channel))
	}
	common.ApiSuccess(c, gin.H{"items": items})
}

func validateURLField(value string) error {
	if value == "" {
		return nil
	}
	parsed, err := url.Parse(value)
	if err != nil || parsed == nil || parsed.Host == "" || parsed.User != nil {
		return errors.New("URL is invalid")
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return errors.New("URL must use http or https")
	}
	return nil
}

func SaveAlertChannel(c *gin.Context) {
	var input alertChannelInput
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid alert channel payload")
		return
	}
	name := strings.TrimSpace(input.Name)
	if name == "" || len([]rune(name)) > 128 {
		common.ApiErrorMsg(c, "channel name is required and must be <= 128 characters")
		return
	}
	channelType := strings.ToLower(strings.TrimSpace(input.Type))
	switch channelType {
	case "email", "webhook", "bark", "gotify":
	default:
		common.ApiErrorMsg(c, "unsupported alert channel type")
		return
	}
	email := strings.TrimSpace(input.Email)
	webhookURL := strings.TrimSpace(input.WebhookURL)
	barkURL := strings.TrimSpace(input.BarkURL)
	gotifyURL := strings.TrimSpace(input.GotifyURL)
	if channelType == "email" && email == "" {
		common.ApiErrorMsg(c, "email recipient is required")
		return
	}
	for _, value := range []string{webhookURL, barkURL, gotifyURL} {
		if err := validateURLField(value); err != nil {
			common.ApiError(c, err)
			return
		}
	}
	if channelType == "webhook" && webhookURL == "" {
		common.ApiErrorMsg(c, "webhook URL is required")
		return
	}
	if channelType == "bark" && barkURL == "" {
		common.ApiErrorMsg(c, "Bark URL is required")
		return
	}
	if channelType == "gotify" && gotifyURL == "" {
		common.ApiErrorMsg(c, "Gotify URL is required")
		return
	}
	gotifyPriority := input.GotifyPriority
	if gotifyPriority < 0 || gotifyPriority > 10 {
		gotifyPriority = 5
	}
	now := common.GetTimestamp()
	channel := customstore.CustomAlertChannel{
		ID:             input.ID,
		Name:           name,
		Type:           channelType,
		Enabled:        input.Enabled,
		Email:          email,
		WebhookURL:     webhookURL,
		BarkURL:        barkURL,
		GotifyURL:      gotifyURL,
		GotifyPriority: gotifyPriority,
		UpdatedAt:      now,
	}
	if strings.TrimSpace(input.WebhookSecret) != "" {
		encrypted, err := customalert.EncryptSecret(strings.TrimSpace(input.WebhookSecret))
		if err != nil {
			common.ApiError(c, err)
			return
		}
		channel.WebhookSecret = encrypted
	}
	if strings.TrimSpace(input.GotifyToken) != "" {
		encrypted, err := customalert.EncryptSecret(strings.TrimSpace(input.GotifyToken))
		if err != nil {
			common.ApiError(c, err)
			return
		}
		channel.GotifyToken = encrypted
	}
	if channel.ID > 0 {
		var existing customstore.CustomAlertChannel
		if err := model.DB.First(&existing, channel.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				common.ApiErrorStatus(c, http.StatusNotFound, errors.New("alert channel not found"), nil)
				return
			}
			common.ApiError(c, err)
			return
		}
		if channel.WebhookSecret == "" {
			channel.WebhookSecret = existing.WebhookSecret
		}
		if channel.GotifyToken == "" {
			channel.GotifyToken = existing.GotifyToken
		}
		channel.CreatedAt = existing.CreatedAt
		if err := model.DB.Save(&channel).Error; err != nil {
			common.ApiError(c, err)
			return
		}
		common.ApiSuccess(c, sanitizedAlertChannel(channel))
		return
	}
	channel.CreatedAt = now
	if err := model.DB.Create(&channel).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, sanitizedAlertChannel(channel))
}

func DeleteAlertChannel(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid alert channel id")
		return
	}
	if err := model.DB.Delete(&customstore.CustomAlertChannel{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func TestAlertChannel(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid alert channel id")
		return
	}
	var channel customstore.CustomAlertChannel
	if err := model.DB.First(&channel, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	if err := customalert.SendTestChannel(&channel); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"ok": true, "sent_at": time.Now().Unix()})
}
