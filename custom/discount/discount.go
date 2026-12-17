package discount

import (
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
)

const (
	SceneConsume      = "consume"
	SceneTopup        = "topup"
	SceneSubscription = "subscription"
	SceneAll          = "all"
)

type Resolution struct {
	Multiplier    float64 `json:"multiplier"`
	RuleID        int     `json:"rule_id,omitempty"`
	RuleName      string  `json:"rule_name,omitempty"`
	TargetType    string  `json:"target_type,omitempty"`
	TargetValue   string  `json:"target_value,omitempty"`
	Scene         string  `json:"scene,omitempty"`
	Priority      int     `json:"priority,omitempty"`
	EffectiveFrom int64   `json:"effective_from,omitempty"`
	EffectiveTo   int64   `json:"effective_to,omitempty"`
}

func Enabled() bool {
	return customsettings.GetBool(customsettings.DiscountEnabled)
}

var (
	rulesMu       sync.RWMutex
	rulesCache    []customstore.CustomDiscountRule
	rulesLoadedAt time.Time
	patternCache  sync.Map
)

func InvalidateRuleCache() {
	rulesMu.Lock()
	rulesCache = nil
	rulesLoadedAt = time.Time{}
	rulesMu.Unlock()
}

func loadRules() []customstore.CustomDiscountRule {
	rulesMu.RLock()
	if rulesCache != nil && time.Since(rulesLoadedAt) < 10*time.Second {
		out := append([]customstore.CustomDiscountRule(nil), rulesCache...)
		rulesMu.RUnlock()
		return out
	}
	rulesMu.RUnlock()
	rulesMu.Lock()
	defer rulesMu.Unlock()
	if rulesCache != nil && time.Since(rulesLoadedAt) < 10*time.Second {
		return append([]customstore.CustomDiscountRule(nil), rulesCache...)
	}
	var rows []customstore.CustomDiscountRule
	if model.DB != nil {
		_ = model.DB.Where("enabled = ?", true).Find(&rows).Error
	}
	rulesCache = rows
	rulesLoadedAt = time.Now()
	return append([]customstore.CustomDiscountRule(nil), rows...)
}

func matchModelPattern(pattern, modelName string) bool {
	pattern = strings.ToLower(strings.TrimSpace(pattern))
	if pattern == "" || pattern == "*" {
		return true
	}
	modelName = strings.ToLower(strings.TrimSpace(modelName))
	if !strings.Contains(pattern, "*") {
		return pattern == modelName
	}
	if cached, ok := patternCache.Load(pattern); ok {
		if re, ok := cached.(*regexp.Regexp); ok {
			return re.MatchString(modelName)
		}
	}
	escaped := regexp.QuoteMeta(pattern)
	escaped = strings.ReplaceAll(escaped, `\*`, `.*`)
	re, err := regexp.Compile("^" + escaped + "$")
	if err != nil {
		return false
	}
	patternCache.Store(pattern, re)
	return re.MatchString(modelName)
}

func Resolve(userID int, userGroup string, scene string, modelName string, now time.Time) Resolution {
	result := Resolution{Multiplier: 1}
	if !Enabled() || model.DB == nil {
		return result
	}
	scene = strings.ToLower(strings.TrimSpace(scene))
	if scene == "" {
		scene = SceneConsume
	}
	if userGroup == "" && userID > 0 {
		if group, err := model.GetUserGroup(userID, false); err == nil {
			userGroup = group
		}
	}
	nowUnix := now.Unix()
	if nowUnix <= 0 {
		nowUnix = time.Now().Unix()
	}
	userIDValue := strconv.Itoa(userID)
	candidates := make([]customstore.CustomDiscountRule, 0, 4)
	for _, rule := range loadRules() {
		if !rule.Enabled {
			continue
		}
		if rule.EffectiveFrom > 0 && nowUnix < rule.EffectiveFrom {
			continue
		}
		if rule.EffectiveTo > 0 && nowUnix > rule.EffectiveTo {
			continue
		}
		if rule.Scene != "" && rule.Scene != SceneAll && rule.Scene != scene {
			continue
		}
		switch strings.ToLower(strings.TrimSpace(rule.TargetType)) {
		case "user":
			if userID <= 0 || strings.TrimSpace(rule.TargetValue) != userIDValue {
				continue
			}
		case "user_group":
			if userGroup == "" || !strings.EqualFold(strings.TrimSpace(rule.TargetValue), userGroup) {
				continue
			}
		default:
			continue
		}
		if scene == SceneConsume && !matchModelPattern(rule.ModelPattern, modelName) {
			continue
		}
		if rule.Multiplier <= 0 {
			continue
		}
		candidates = append(candidates, rule)
	}
	if len(candidates) == 0 {
		return result
	}
	targetRank := func(rule customstore.CustomDiscountRule) int {
		if strings.EqualFold(rule.TargetType, "user") {
			return 2
		}
		return 1
	}
	modelRank := func(rule customstore.CustomDiscountRule) int {
		pattern := strings.TrimSpace(rule.ModelPattern)
		if pattern == "" || pattern == "*" {
			return 0
		}
		return 1
	}
	sort.SliceStable(candidates, func(i, j int) bool {
		left, right := candidates[i], candidates[j]
		if left.Priority != right.Priority {
			return left.Priority > right.Priority
		}
		if targetRank(left) != targetRank(right) {
			return targetRank(left) > targetRank(right)
		}
		if modelRank(left) != modelRank(right) {
			return modelRank(left) > modelRank(right)
		}
		if left.Multiplier != right.Multiplier {
			return left.Multiplier < right.Multiplier
		}
		return left.ID < right.ID
	})
	best := candidates[0]
	return Resolution{
		Multiplier:    best.Multiplier,
		RuleID:        best.ID,
		RuleName:      best.Name,
		TargetType:    best.TargetType,
		TargetValue:   best.TargetValue,
		Scene:         best.Scene,
		Priority:      best.Priority,
		EffectiveFrom: best.EffectiveFrom,
		EffectiveTo:   best.EffectiveTo,
	}
}

func ResolveConsumeMultiplier(userID int, userGroup string, modelName string) float64 {
	return Resolve(userID, userGroup, SceneConsume, modelName, time.Now()).Multiplier
}

func ResolveTopupMultiplier(userID int, userGroup string, amount float64) float64 {
	_ = amount
	return Resolve(userID, userGroup, SceneTopup, "", time.Now()).Multiplier
}

func ResolveSubscriptionMultiplier(userID int, userGroup string, amount float64) float64 {
	_ = amount
	return Resolve(userID, userGroup, SceneSubscription, "", time.Now()).Multiplier
}
