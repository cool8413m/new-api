package alert

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/QuantumNous/new-api/common"
	custommonitor "github.com/QuantumNous/new-api/custom/monitor"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
)

type EvaluatorHandler struct{}

func NewEvaluatorHandler() *EvaluatorHandler {
	return &EvaluatorHandler{}
}

func (h *EvaluatorHandler) Type() string {
	return "custom_alert_eval"
}

func (h *EvaluatorHandler) Enabled() bool {
	return customsettings.GetBool(customsettings.AlertEnabled)
}

func (h *EvaluatorHandler) Interval() time.Duration {
	seconds := customsettings.GetInt(customsettings.AlertEvalIntervalSeconds, 30)
	if seconds < 5 {
		seconds = 5
	}
	if seconds > 86400 {
		seconds = 86400
	}
	return time.Duration(seconds) * time.Second
}

func (h *EvaluatorHandler) NewPayload() any {
	return nil
}

func (h *EvaluatorHandler) Run(ctx context.Context, task *model.SystemTask, runnerID string) {
	status := model.SystemTaskStatusSucceeded
	errorMessage := ""
	if err := Evaluate(ctx); err != nil {
		status = model.SystemTaskStatusFailed
		errorMessage = err.Error()
	}
	if task == nil {
		return
	}
	if err := model.FinishSystemTask(task.TaskID, runnerID, status, nil, errorMessage); err != nil {
		logger.LogWarn(ctx, common.LogText("alert evaluator finish task failed: %v", err))
	}
}

func Evaluate(ctx context.Context) error {
	if ctx == nil {
		ctx = context.Background()
	}
	if model.DB == nil {
		return errors.New("database unavailable")
	}
	var rules []customstore.CustomAlertRule
	if err := model.DB.Order("id ASC").Find(&rules).Error; err != nil {
		return err
	}
	if len(rules) == 0 {
		return nil
	}
	overview := custommonitor.GetOverview()
	values := MetricValues(overview)
	now := time.Now().Unix()
	repeatInterval := int64(customsettings.GetInt(customsettings.AlertRepeatIntervalSec, 3600))
	for i := range rules {
		rule := &rules[i]
		var active customstore.CustomAlertEvent
		activeErr := model.DB.Where("rule_id = ? AND status = ?", rule.ID, "firing").Order("id DESC").First(&active).Error
		hasActive := activeErr == nil
		if !rule.Enabled {
			if rule.PendingSince != 0 {
				rule.PendingSince = 0
				rule.UpdatedAt = now
				_ = model.DB.Model(rule).Updates(map[string]any{"pending_since": 0, "updated_at": now}).Error
			}
			if hasActive {
				resolveEvent(ctx, rule, &active, now, "Rule disabled")
			}
			continue
		}
		if rule.SilenceUntil > now {
			continue
		}
		value, ok := values[rule.Metric]
		if !ok {
			continue
		}
		breached := compares(value, rule.Operator, rule.Threshold)
		if breached {
			if rule.PendingSince == 0 {
				rule.PendingSince = now
				rule.UpdatedAt = now
				_ = model.DB.Model(rule).Updates(map[string]any{"pending_since": now, "updated_at": now}).Error
			}
			if rule.DurationSeconds > 0 && now-rule.PendingSince < int64(rule.DurationSeconds) {
				continue
			}
			message := fmt.Sprintf("%s: %s is %.2f (threshold %s %.2f)",
				rule.Name, rule.Metric, value, rule.Operator, rule.Threshold)
			if !hasActive {
				event := customstore.CustomAlertEvent{
					RuleID:          rule.ID,
					RuleName:        rule.Name,
					Metric:          rule.Metric,
					Severity:        rule.Severity,
					Status:          "firing",
					Value:           value,
					Threshold:       rule.Threshold,
					Message:         message,
					StartedAt:       now,
					LastEvaluatedAt: now,
					CreatedAt:       now,
					UpdatedAt:       now,
				}
				if err := model.DB.Create(&event).Error; err != nil {
					logger.LogWarn(ctx, common.LogText("alert event create failed: rule=%d err=%v", rule.ID, err))
					continue
				}
				if NotifyEvent(ctx, &event) > 0 {
					event.LastNotifiedAt = now
					_ = model.DB.Model(&event).Update("last_notified_at", now).Error
				}
				continue
			}
			active.Value = value
			active.Threshold = rule.Threshold
			active.Message = message
			active.LastEvaluatedAt = now
			active.UpdatedAt = now
			if repeatInterval >= 0 && now-active.LastNotifiedAt >= repeatInterval {
				if NotifyEvent(ctx, &active) > 0 {
					active.LastNotifiedAt = now
				}
			}
			_ = model.DB.Save(&active).Error
			continue
		}
		if rule.PendingSince != 0 {
			rule.PendingSince = 0
			rule.UpdatedAt = now
			_ = model.DB.Model(rule).Updates(map[string]any{"pending_since": 0, "updated_at": now}).Error
		}
		if hasActive {
			resolveEvent(ctx, rule, &active, now, fmt.Sprintf("%s recovered: %s is %.2f", rule.Name, rule.Metric, value))
		}
	}
	return nil
}

func resolveEvent(ctx context.Context, rule *customstore.CustomAlertRule, event *customstore.CustomAlertEvent, now int64, message string) {
	event.Status = "resolved"
	event.ResolvedAt = now
	event.LastEvaluatedAt = now
	event.UpdatedAt = now
	if message != "" {
		event.Message = message
	}
	if err := model.DB.Save(event).Error; err != nil {
		logger.LogWarn(ctx, common.LogText("alert resolve event failed: rule=%d err=%v", rule.ID, err))
		return
	}
	if NotifyEvent(ctx, event) > 0 {
		event.LastNotifiedAt = now
		_ = model.DB.Model(event).Update("last_notified_at", now).Error
	}
}
