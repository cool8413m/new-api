package errornorm

import (
	"regexp"
	"strings"
)

type Definition struct {
	Code       string `json:"code"`
	Category   string `json:"category"`
	Retryable  bool   `json:"retryable"`
	HTTPStatus int    `json:"http_status"`
}

const (
	CodeContentPolicy       = "task.failed.content_policy"
	CodeInvalidInput        = "task.failed.invalid_input"
	CodeInsufficientQuota   = "task.failed.insufficient_quota"
	CodeRateLimited         = "task.failed.rate_limited"
	CodeAuth                = "task.failed.auth"
	CodeProviderUnavailable = "task.failed.provider_unavailable"
	CodeTimeout             = "task.failed.timeout"
	CodePollFailed          = "task.failed.poll_failed"
	CodeNotFound            = "task.failed.not_found"
	CodeCancelled           = "task.failed.cancelled"
	CodeUnknown             = "task.failed.unknown"
)

var Definitions = map[string]Definition{
	CodeContentPolicy:       {Code: CodeContentPolicy, Category: "content", Retryable: false, HTTPStatus: 400},
	CodeInvalidInput:        {Code: CodeInvalidInput, Category: "input", Retryable: false, HTTPStatus: 400},
	CodeInsufficientQuota:   {Code: CodeInsufficientQuota, Category: "quota", Retryable: true, HTTPStatus: 402},
	CodeRateLimited:         {Code: CodeRateLimited, Category: "rate_limit", Retryable: true, HTTPStatus: 429},
	CodeAuth:                {Code: CodeAuth, Category: "auth", Retryable: false, HTTPStatus: 401},
	CodeProviderUnavailable: {Code: CodeProviderUnavailable, Category: "upstream", Retryable: true, HTTPStatus: 503},
	CodeTimeout:             {Code: CodeTimeout, Category: "timeout", Retryable: true, HTTPStatus: 504},
	CodePollFailed:          {Code: CodePollFailed, Category: "poll", Retryable: true, HTTPStatus: 502},
	CodeNotFound:            {Code: CodeNotFound, Category: "poll", Retryable: false, HTTPStatus: 404},
	CodeCancelled:           {Code: CodeCancelled, Category: "cancelled", Retryable: false, HTTPStatus: 499},
	CodeUnknown:             {Code: CodeUnknown, Category: "unknown", Retryable: false, HTTPStatus: 500},
}

// OrderedCodes is stable for admin selectors and API documentation.
var OrderedCodes = []string{
	CodeContentPolicy,
	CodeInvalidInput,
	CodeInsufficientQuota,
	CodeRateLimited,
	CodeAuth,
	CodeProviderUnavailable,
	CodeTimeout,
	CodePollFailed,
	CodeNotFound,
	CodeCancelled,
	CodeUnknown,
}

type builtinRule struct {
	target  string
	pattern *regexp.Regexp
}

const keywordPattern = `(?i)(` +
	`content[_ -]?(policy|filter|moderation|violation)|sensitive|nsfw|unsafe|safety|moderation|violat|` +
	`违规|敏感|审核|内容不符合|涉政|色情|暴力` +
	`)`

const quotaPattern = `(?i)(` +
	`insufficient.*(balance|quota|credit|fund)|balance.*(low|insufficient|empty)|credit.*(low|insufficient|empty)|` +
	`quota.*(exceed|exhaust|insufficient|used up|reached)|out of credits?|no (available )?credits?|` +
	`account.*balance|billing.*(limit|exceed)|余额不足|积分不足|额度不足|账户余额|余额.*不足|配额不足|欠费|充值` +
	`)`

const rateLimitPattern = `(?i)(` +
	`rate[_ -]?limit|too many requests|request.*(too frequent|throttl)|concurren.*limit|` +
	`请求过于频繁|请求太频繁|限流|频率过高|并发.*限制` +
	`)`

const authPattern = `(?i)(` +
	`unauthori[sz]ed|invalid.*(api[_ -]?key|token|credential|secret)|authentication|permission denied|` +
	`access denied|forbidden|expired.*(token|key)|认证失败|鉴权失败|密钥无效|令牌无效|未授权|无权限` +
	`)`

const timeoutPattern = `(?i)(` +
	`time[_ -]?out|timed out|deadline exceeded|gateway timeout|` +
	`超时|响应过慢|处理超时` +
	`)`

const unavailablePattern = `(?i)(` +
	`service[_ -]?unavailable|temporarily unavailable|overloaded|server error|internal error|` +
	`bad gateway|upstream.*(error|fail)|model.*busy|too busy|maintenance|` +
	`服务不可用|系统繁忙|服务异常|上游.*错误|上游.*失败|维护中|繁忙` +
	`)`

const pollPattern = `(?i)(` +
	`failed to (query|fetch|get).*task|task.*(not found|status query)|poll.*fail|` +
	`任务.*查询.*失败|查询.*任务.*失败|任务不存在` +
	`)`

const invalidPattern = `(?i)(` +
	`invalid|bad request|unsupported|not supported|missing.*(field|param)|malformed|` +
	`参数|不合法|不支持|格式错误|缺少.*参数|校验失败` +
	`)`

var builtinRules = []builtinRule{
	{CodeContentPolicy, regexp.MustCompile(keywordPattern)},
	{CodeInsufficientQuota, regexp.MustCompile(quotaPattern)},
	{CodeCancelled, regexp.MustCompile(`(?i)(cancelled|canceled|aborted|用户取消|已取消)`)},
	{CodeRateLimited, regexp.MustCompile(rateLimitPattern)},
	{CodeAuth, regexp.MustCompile(authPattern)},
	{CodeNotFound, regexp.MustCompile(`(?i)(upstream task not found|任务不存在)`)},
	{CodePollFailed, regexp.MustCompile(pollPattern)},
	{CodeTimeout, regexp.MustCompile(timeoutPattern)},
	{CodeProviderUnavailable, regexp.MustCompile(unavailablePattern)},
	{CodeInvalidInput, regexp.MustCompile(invalidPattern)},
}

func MatchBuiltin(text string) string {
	text = strings.TrimSpace(text)
	if text == "" {
		return ""
	}
	for _, rule := range builtinRules {
		if rule.pattern.MatchString(text) {
			return rule.target
		}
	}
	return ""
}
