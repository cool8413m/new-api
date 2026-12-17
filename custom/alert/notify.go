package alert

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
)

type EventPayload struct {
	ID         int     `json:"id"`
	RuleID     int     `json:"rule_id"`
	RuleName   string  `json:"rule_name"`
	Metric     string  `json:"metric"`
	Severity   string  `json:"severity"`
	Status     string  `json:"status"`
	Value      float64 `json:"value"`
	Threshold  float64 `json:"threshold"`
	Message    string  `json:"message"`
	StartedAt  int64   `json:"started_at"`
	ResolvedAt int64   `json:"resolved_at,omitempty"`
}

func payloadForEvent(event *customstore.CustomAlertEvent) EventPayload {
	if event == nil {
		return EventPayload{}
	}
	return EventPayload{
		ID:         event.ID,
		RuleID:     event.RuleID,
		RuleName:   event.RuleName,
		Metric:     event.Metric,
		Severity:   event.Severity,
		Status:     event.Status,
		Value:      event.Value,
		Threshold:  event.Threshold,
		Message:    event.Message,
		StartedAt:  event.StartedAt,
		ResolvedAt: event.ResolvedAt,
	}
}

func NotifyEvent(ctx context.Context, event *customstore.CustomAlertEvent) int {
	if event == nil || model.DB == nil {
		return 0
	}
	var channels []customstore.CustomAlertChannel
	if err := model.DB.Where("enabled = ?", true).Order("id ASC").Find(&channels).Error; err != nil {
		logger.LogWarn(ctx, common.LogText("alert notification channel query failed: %v", err))
		return 0
	}
	if len(channels) == 0 {
		return 0
	}
	payload := payloadForEvent(event)
	sent := 0
	for i := range channels {
		if err := SendToChannel(ctx, &channels[i], payload); err != nil {
			logger.LogWarn(ctx, common.LogText("alert notification failed: channel=%s type=%s err=%v", channels[i].Name, channels[i].Type, err))
			continue
		}
		sent++
	}
	return sent
}

func SendTestChannel(channel *customstore.CustomAlertChannel) error {
	if channel == nil {
		return fmt.Errorf("alert channel is required")
	}
	now := common.GetTimestamp()
	payload := EventPayload{
		RuleID:    0,
		RuleName:  "Test alert",
		Metric:    "system.cpu_usage",
		Severity:  "info",
		Status:    "firing",
		Value:     0,
		Threshold: 0,
		Message:   "This is a test alert notification from the gateway.",
		StartedAt: now,
	}
	return SendToChannel(context.Background(), channel, payload)
}

func SendToChannel(ctx context.Context, channel *customstore.CustomAlertChannel, payload EventPayload) error {
	if channel == nil {
		return fmt.Errorf("channel is nil")
	}
	subject := fmt.Sprintf("[%s] %s: %s", strings.ToUpper(payload.Severity), payload.RuleName, payload.Status)
	content := fmt.Sprintf("%s\nMetric: %s\nValue: %v\nThreshold: %v\nTime: %s",
		payload.Message, payload.Metric, payload.Value, payload.Threshold,
		time.Now().UTC().Format(time.RFC3339))
	switch strings.ToLower(strings.TrimSpace(channel.Type)) {
	case "email":
		if strings.TrimSpace(channel.Email) == "" {
			return fmt.Errorf("email recipient is empty")
		}
		return common.SendEmail(subject, channel.Email, content)
	case "webhook":
		return sendWebhook(ctx, channel, payload)
	case "bark":
		return sendBark(ctx, channel, subject, content)
	case "gotify":
		return sendGotify(ctx, channel, subject, content)
	default:
		return fmt.Errorf("unsupported channel type: %s", channel.Type)
	}
}

func notificationClient() *http.Client {
	client := *service.GetSSRFProtectedHTTPClient()
	client.Timeout = 15 * time.Second
	return &client
}

func sendWebhook(ctx context.Context, channel *customstore.CustomAlertChannel, payload EventPayload) error {
	webhookURL := strings.TrimSpace(channel.WebhookURL)
	if webhookURL == "" {
		return fmt.Errorf("webhook url is empty")
	}
	if err := service.ValidateSSRFProtectedFetchURL(webhookURL); err != nil {
		return err
	}
	body, err := common.Marshal(payload)
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, webhookURL, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if channel.WebhookSecret != "" {
		secret, err := DecryptSecret(channel.WebhookSecret)
		if err != nil {
			return err
		}
		if secret != "" {
			mac := hmac.New(sha256.New, []byte(secret))
			_, _ = mac.Write(body)
			req.Header.Set("X-Custom-Alert-Signature", hex.EncodeToString(mac.Sum(nil)))
		}
	}
	resp, err := notificationClient().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("webhook returned status %d", resp.StatusCode)
	}
	return nil
}

func sendBark(ctx context.Context, channel *customstore.CustomAlertChannel, subject, content string) error {
	barkURL := strings.TrimSpace(channel.BarkURL)
	if barkURL == "" {
		return fmt.Errorf("bark url is empty")
	}
	finalURL := strings.ReplaceAll(barkURL, "{{title}}", url.PathEscape(subject))
	finalURL = strings.ReplaceAll(finalURL, "{{content}}", url.PathEscape(content))
	if !strings.Contains(barkURL, "{{title}}") && !strings.Contains(barkURL, "{{content}}") {
		finalURL = strings.TrimRight(finalURL, "/") + "/" + url.PathEscape(subject) + "/" + url.PathEscape(content)
	}
	if err := service.ValidateSSRFProtectedFetchURL(finalURL); err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, finalURL, nil)
	if err != nil {
		return err
	}
	resp, err := notificationClient().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("bark returned status %d", resp.StatusCode)
	}
	return nil
}

func sendGotify(ctx context.Context, channel *customstore.CustomAlertChannel, subject, content string) error {
	gotifyURL := strings.TrimSpace(channel.GotifyURL)
	if gotifyURL == "" {
		return fmt.Errorf("gotify url is empty")
	}
	token, err := DecryptSecret(channel.GotifyToken)
	if err != nil {
		return err
	}
	if strings.TrimSpace(token) == "" {
		return fmt.Errorf("gotify token is empty")
	}
	endpoint := strings.TrimRight(gotifyURL, "/") + "/message?token=" + url.QueryEscape(token)
	if err := service.ValidateSSRFProtectedFetchURL(endpoint); err != nil {
		return err
	}
	priority := channel.GotifyPriority
	if priority < 0 || priority > 10 {
		priority = 5
	}
	body, err := common.Marshal(map[string]any{
		"title":    subject,
		"message":  content,
		"priority": priority,
	})
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := notificationClient().Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("gotify returned status %d", resp.StatusCode)
	}
	return nil
}
