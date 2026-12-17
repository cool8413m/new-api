package errornorm

import (
	"errors"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type Input struct {
	TaskID      string
	Scope       string
	ChannelID   int
	ChannelType int
	ChannelName string
	PluginKey   string
	Model       string
	Code        string
	Message     string
	StatusCode  int
	Language    string
}

type Result struct {
	Code       string `json:"code"`
	Category   string `json:"category"`
	Retryable  bool   `json:"retryable"`
	HTTPStatus int    `json:"http_status"`
	MessageKey string `json:"message_key"`
	Message    string `json:"message"`
	RawCode    string `json:"-"`
	RawMessage string `json:"-"`
}

func newResult(code string, status int, lang string) Result {
	def, ok := Definitions[code]
	if !ok {
		code = CodeUnknown
		def = Definitions[CodeUnknown]
	}
	if status < 400 || status > 599 {
		status = def.HTTPStatus
	}
	return Result{
		Code:       code,
		Category:   def.Category,
		Retryable:  def.Retryable,
		HTTPStatus: status,
		MessageKey: code,
		Message:    LocalizedMessage(code, lang),
	}
}

var (
	rulesMu       sync.RWMutex
	rulesCache    []customstore.CustomErrorRule
	rulesLoadedAt time.Time
)

const rulesTTL = 15 * time.Second

func InvalidateRuleCache() {
	rulesMu.Lock()
	rulesCache = nil
	rulesLoadedAt = time.Time{}
	rulesMu.Unlock()
}

func loadRules() []customstore.CustomErrorRule {
	rulesMu.RLock()
	if rulesCache != nil && time.Since(rulesLoadedAt) < rulesTTL {
		out := append([]customstore.CustomErrorRule(nil), rulesCache...)
		rulesMu.RUnlock()
		return out
	}
	rulesMu.RUnlock()

	rulesMu.Lock()
	defer rulesMu.Unlock()
	if rulesCache != nil && time.Since(rulesLoadedAt) < rulesTTL {
		return append([]customstore.CustomErrorRule(nil), rulesCache...)
	}
	var rows []customstore.CustomErrorRule
	if model.DB != nil {
		if err := model.DB.Where("enabled = ?", true).Order("priority ASC, id ASC").Find(&rows).Error; err != nil {
			rows = nil
		}
	}
	rulesCache = rows
	rulesLoadedAt = time.Now()
	return append([]customstore.CustomErrorRule(nil), rows...)
}

func scopeMatches(rule customstore.CustomErrorRule, in Input) bool {
	switch strings.ToLower(strings.TrimSpace(rule.Scope)) {
	case "", "global":
		return true
	case "channel_type":
		return strings.TrimSpace(rule.ScopeValue) == strconv.Itoa(in.ChannelType)
	case "channel":
		return strings.TrimSpace(rule.ScopeValue) == strconv.Itoa(in.ChannelID)
	case "plugin":
		return in.PluginKey != "" && strings.EqualFold(strings.TrimSpace(rule.ScopeValue), in.PluginKey)
	case "model":
		return in.Model != "" && strings.EqualFold(strings.TrimSpace(rule.ScopeValue), in.Model)
	default:
		return false
	}
}

func matchValue(rule customstore.CustomErrorRule, in Input) bool {
	value := strings.TrimSpace(rule.MatchValue)
	if value == "" {
		return false
	}
	switch strings.ToLower(strings.TrimSpace(rule.MatchType)) {
	case "code":
		return strings.EqualFold(value, strings.TrimSpace(in.Code))
	case "status":
		status, err := strconv.Atoi(value)
		if err != nil {
			parts := strings.SplitSeq(value, ",")
			for part := range parts {
				if parsed, parseErr := strconv.Atoi(strings.TrimSpace(part)); parseErr == nil && parsed == in.StatusCode {
					return true
				}
			}
			return false
		}
		return status == in.StatusCode
	case "keyword":
		text := strings.ToLower(strings.TrimSpace(in.Message))
		if text == "" {
			return false
		}
		fields := strings.FieldsFunc(value, func(r rune) bool {
			return r == '\n' || r == '\r' || r == ',' || r == '，' || r == ';' || r == '；' || r == '|'
		})
		for _, keyword := range fields {
			keyword = strings.ToLower(strings.TrimSpace(keyword))
			if keyword != "" && strings.Contains(text, keyword) {
				return true
			}
		}
		return false
	case "regex":
		re, err := regexp.Compile(value)
		if err != nil {
			return false
		}
		if in.Message != "" && re.MatchString(in.Message) {
			return true
		}
		return in.Code != "" && re.MatchString(in.Code)
	default:
		return false
	}
}

func scopeRank(rule customstore.CustomErrorRule) int {
	switch strings.ToLower(strings.TrimSpace(rule.Scope)) {
	case "channel":
		return 0
	case "plugin":
		return 1
	case "channel_type":
		return 2
	case "model":
		return 3
	default:
		return 4
	}
}

func Normalize(in Input) Result {
	lang := in.Language
	if lang == "" {
		lang = "en"
	}
	if !customsettings.GetBool(customsettings.ErrorNormalizationEnabled) {
		def := Definitions[CodeUnknown]
		return Result{
			Code:       in.Code,
			Category:   def.Category,
			Retryable:  def.Retryable,
			HTTPStatus: in.StatusCode,
			MessageKey: CodeUnknown,
			Message:    common.PublicErrorText(in.Message),
			RawCode:    in.Code,
			RawMessage: in.Message,
		}
	}

	rules := loadRules()
	matches := make([]customstore.CustomErrorRule, 0, 4)
	for _, rule := range rules {
		if !scopeMatches(rule, in) || !matchValue(rule, in) {
			continue
		}
		matches = append(matches, rule)
	}
	sort.SliceStable(matches, func(i, j int) bool {
		if matches[i].Priority != matches[j].Priority {
			return matches[i].Priority < matches[j].Priority
		}
		left, right := scopeRank(matches[i]), scopeRank(matches[j])
		if left != right {
			return left < right
		}
		return matches[i].ID < matches[j].ID
	})
	if len(matches) > 0 {
		result := newResult(matches[0].TargetCode, in.StatusCode, lang)
		result.RawCode = in.Code
		result.RawMessage = in.Message
		if strings.TrimSpace(matches[0].TargetMessageKey) != "" {
			result.MessageKey = strings.TrimSpace(matches[0].TargetMessageKey)
		}
		return result
	}

	target := MatchBuiltin(in.Code + " " + in.Message)
	if target == "" {
		switch in.StatusCode {
		case 400, 422:
			target = CodeInvalidInput
		case 401, 403:
			target = CodeAuth
		case 402:
			target = CodeInsufficientQuota
		case 408, 504, 524:
			target = CodeTimeout
		case 429:
			target = CodeRateLimited
		default:
			if in.StatusCode >= 500 && in.StatusCode <= 599 {
				target = CodeProviderUnavailable
			}
		}
	}
	if target == "" {
		target = CodeUnknown
	}
	result := newResult(target, in.StatusCode, lang)
	result.RawCode = in.Code
	result.RawMessage = in.Message
	return result
}

func taskInput(task *model.Task, rawCode, rawReason string, statusCode int) Input {
	in := Input{
		Code:       rawCode,
		Message:    rawReason,
		StatusCode: statusCode,
	}
	if task == nil {
		return in
	}
	in.TaskID = task.TaskID
	in.ChannelID = task.ChannelId
	in.Model = task.Properties.OriginModelName
	if in.Model == "" && task.PrivateData.BillingContext != nil {
		in.Model = task.PrivateData.BillingContext.OriginModelName
	}
	if task.PrivateData.Execution != nil && task.PrivateData.Execution.TaskPlugin != nil {
		in.PluginKey = task.PrivateData.Execution.TaskPlugin.Key
	}
	if task.ChannelId > 0 && model.DB != nil {
		if channel, err := model.CacheGetChannel(task.ChannelId); err == nil && channel != nil {
			in.ChannelType = channel.Type
			in.ChannelName = channel.Name
		}
	}
	return in
}

func NormalizeTaskFailure(task *model.Task, rawCode, rawReason string, statusCode int) Result {
	result := Normalize(taskInput(task, rawCode, rawReason, statusCode))
	RecordTaskFailure(task, rawCode, rawReason, result)
	return result
}

func RecordTaskFailure(task *model.Task, rawCode, rawReason string, result Result) {
	if task == nil || task.TaskID == "" || model.DB == nil {
		return
	}
	row := customstore.CustomTaskFailure{
		TaskID:         task.TaskID,
		Platform:       string(task.Platform),
		ChannelID:      task.ChannelId,
		PluginKey:      resultPluginKey(task),
		ModelName:      task.Properties.OriginModelName,
		RawCode:        rawCode,
		RawMessage:     rawReason,
		NormalizedCode: result.Code,
		CreatedAt:      common.GetTimestamp(),
	}
	var existing customstore.CustomTaskFailure
	err := model.DB.Where("task_id = ?", task.TaskID).First(&existing).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		_ = model.DB.Create(&row).Error
		return
	}
	if err == nil {
		existing.NormalizedCode = row.NormalizedCode
		existing.RawCode = row.RawCode
		existing.RawMessage = row.RawMessage
		existing.Platform = row.Platform
		existing.ChannelID = row.ChannelID
		existing.PluginKey = row.PluginKey
		existing.ModelName = row.ModelName
		_ = model.DB.Save(&existing).Error
	}
}

func resultPluginKey(task *model.Task) string {
	if task != nil && task.PrivateData.Execution != nil && task.PrivateData.Execution.TaskPlugin != nil {
		return task.PrivateData.Execution.TaskPlugin.Key
	}
	return ""
}

// ApplyTaskFailure normalizes a failure reason before it is stored on the task
// row and returns the canonical message for FailReason.
func ApplyTaskFailure(task *model.Task, rawCode, rawReason string, statusCode int) Result {
	return NormalizeTaskFailure(task, rawCode, rawReason, statusCode)
}

// PublicTaskFailReason returns the localized, user-safe failure reason for API
// presentation. Raw upstream text stays in the admin-only failure record.
func PublicTaskFailReason(c *gin.Context, task *model.Task) string {
	if task == nil {
		return ""
	}
	if task.Status != model.TaskStatusFailure {
		return task.PublicFailReason()
	}
	lang := RequestLanguage(c)
	if !customsettings.GetBool(customsettings.ErrorNormalizationEnabled) {
		return common.PublicErrorText(task.PublicFailReason())
	}
	if model.DB != nil && task.TaskID != "" {
		var failure customstore.CustomTaskFailure
		if err := model.DB.Where("task_id = ?", task.TaskID).Order("id DESC").First(&failure).Error; err == nil && failure.NormalizedCode != "" {
			return LocalizedMessage(failure.NormalizedCode, lang)
		}
	}
	result := Normalize(taskInput(task, "", task.FailReason, 0))
	return LocalizedMessage(result.Code, lang)
}

func Catalog() []Definition {
	out := make([]Definition, 0, len(OrderedCodes))
	for _, code := range OrderedCodes {
		out = append(out, Definitions[code])
	}
	return out
}

func NormalizeSubmissionError(c *gin.Context, code, message string, status int) Result {
	in := Input{Code: code, Message: message, StatusCode: status}
	if c != nil {
		in.ChannelID = common.GetContextKeyInt(c, constant.ContextKeyChannelId)
		if in.ChannelID == 0 {
			in.ChannelID = c.GetInt("channel_id")
		}
		in.ChannelType = common.GetContextKeyInt(c, constant.ContextKeyChannelType)
		if in.ChannelType == 0 {
			in.ChannelType = c.GetInt("channel_type")
		}
		in.ChannelName = common.GetContextKeyString(c, constant.ContextKeyChannelName)
		if in.ChannelName == "" {
			in.ChannelName = c.GetString("channel_name")
		}
		in.PluginKey = c.GetString("task_plugin_key")
		in.Language = RequestLanguage(c)
	}
	return Normalize(in)
}

// Messages returns a localized message for a code in all supported languages.
func Messages(code string) map[string]string {
	out := make(map[string]string)
	for _, lang := range []string{"en", "zh-CN", "zh-TW", "fr", "ja", "ru", "vi"} {
		out[lang] = LocalizedMessage(code, lang)
	}
	return out
}
