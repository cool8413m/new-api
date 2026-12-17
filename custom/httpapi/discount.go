package customhttp

import (
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	customdiscount "github.com/QuantumNous/new-api/custom/discount"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type discountRuleInput struct {
	ID            int     `json:"id"`
	Name          string  `json:"name"`
	TargetType    string  `json:"target_type"`
	TargetValue   string  `json:"target_value"`
	Scene         string  `json:"scene"`
	ModelPattern  string  `json:"model_pattern"`
	Multiplier    float64 `json:"multiplier"`
	EffectiveFrom int64   `json:"effective_from"`
	EffectiveTo   int64   `json:"effective_to"`
	Priority      int     `json:"priority"`
	Enabled       bool    `json:"enabled"`
	Remark        string  `json:"remark"`
}

func ListDiscountRules(c *gin.Context) {
	rules := make([]customstore.CustomDiscountRule, 0)
	query := model.DB.Order("priority DESC, id ASC")
	if targetType := strings.TrimSpace(c.Query("target_type")); targetType != "" {
		query = query.Where("target_type = ?", targetType)
	}
	if scene := strings.TrimSpace(c.Query("scene")); scene != "" {
		query = query.Where("scene = ?", scene)
	}
	if err := query.Find(&rules).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": rules})
}

func validateDiscountRule(input discountRuleInput) (customstore.CustomDiscountRule, error) {
	name := strings.TrimSpace(input.Name)
	if name == "" || len([]rune(name)) > 128 {
		return customstore.CustomDiscountRule{}, errors.New("discount rule name is required and must be <= 128 characters")
	}
	targetType := strings.ToLower(strings.TrimSpace(input.TargetType))
	if targetType == "" {
		targetType = "user"
	}
	switch targetType {
	case "user":
		targetValue := strings.TrimSpace(input.TargetValue)
		id, err := strconv.Atoi(targetValue)
		if err != nil || id <= 0 {
			return customstore.CustomDiscountRule{}, errors.New("target_value must be a positive user id")
		}
	case "user_group":
		if strings.TrimSpace(input.TargetValue) == "" || len([]rune(input.TargetValue)) > 128 {
			return customstore.CustomDiscountRule{}, errors.New("target_value must be a non-empty user group name")
		}
	default:
		return customstore.CustomDiscountRule{}, errors.New("unsupported target_type")
	}
	targetValue := strings.TrimSpace(input.TargetValue)
	scene := strings.ToLower(strings.TrimSpace(input.Scene))
	if scene == "" {
		scene = customdiscount.SceneConsume
	}
	switch scene {
	case customdiscount.SceneConsume, customdiscount.SceneTopup, customdiscount.SceneSubscription, customdiscount.SceneAll:
	default:
		return customstore.CustomDiscountRule{}, errors.New("unsupported scene")
	}
	pattern := strings.TrimSpace(input.ModelPattern)
	if pattern == "" {
		pattern = "*"
	}
	if len([]rune(pattern)) > 191 {
		return customstore.CustomDiscountRule{}, errors.New("model_pattern is too long")
	}
	multiplier := input.Multiplier
	if math.IsNaN(multiplier) || math.IsInf(multiplier, 0) || multiplier <= 0 || multiplier > 1 {
		return customstore.CustomDiscountRule{}, errors.New("multiplier must be greater than 0 and at most 1")
	}
	if input.EffectiveFrom < 0 || input.EffectiveTo < 0 {
		return customstore.CustomDiscountRule{}, errors.New("effective timestamps must be non-negative")
	}
	if input.EffectiveFrom > 0 && input.EffectiveTo > 0 && input.EffectiveTo < input.EffectiveFrom {
		return customstore.CustomDiscountRule{}, errors.New("effective_to must not be earlier than effective_from")
	}
	priority := input.Priority
	if priority <= 0 {
		priority = 100
	}
	if priority > 10000 {
		priority = 10000
	}
	remark := strings.TrimSpace(input.Remark)
	if len([]rune(remark)) > 500 {
		return customstore.CustomDiscountRule{}, errors.New("remark is too long")
	}
	return customstore.CustomDiscountRule{
		ID:            input.ID,
		Name:          name,
		TargetType:    targetType,
		TargetValue:   targetValue,
		Scene:         scene,
		ModelPattern:  pattern,
		Multiplier:    multiplier,
		EffectiveFrom: input.EffectiveFrom,
		EffectiveTo:   input.EffectiveTo,
		Priority:      priority,
		Enabled:       input.Enabled,
		Remark:        remark,
	}, nil
}

func writeDiscountAudit(ruleID int, operatorID int, action string, before *customstore.CustomDiscountRule, after *customstore.CustomDiscountRule) {
	if model.DB == nil {
		return
	}
	beforeJSON := ""
	afterJSON := ""
	if before != nil {
		if raw, err := common.Marshal(before); err == nil {
			beforeJSON = string(raw)
		}
	}
	if after != nil {
		if raw, err := common.Marshal(after); err == nil {
			afterJSON = string(raw)
		}
	}
	_ = model.DB.Create(&customstore.CustomDiscountAudit{
		RuleID:     ruleID,
		OperatorID: operatorID,
		Action:     action,
		BeforeJSON: beforeJSON,
		AfterJSON:  afterJSON,
		CreatedAt:  common.GetTimestamp(),
	}).Error
}

func SaveDiscountRule(c *gin.Context) {
	var input discountRuleInput
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid discount rule payload")
		return
	}
	rule, err := validateDiscountRule(input)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	now := common.GetTimestamp()
	operatorID := c.GetInt("id")
	if rule.ID > 0 {
		var existing customstore.CustomDiscountRule
		if err := model.DB.First(&existing, rule.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				common.ApiErrorStatus(c, http.StatusNotFound, errors.New("discount rule not found"), nil)
				return
			}
			common.ApiError(c, err)
			return
		}
		before := existing
		rule.CreatedBy = existing.CreatedBy
		rule.CreatedAt = existing.CreatedAt
		rule.UpdatedAt = now
		if err := model.DB.Save(&rule).Error; err != nil {
			common.ApiError(c, err)
			return
		}
		writeDiscountAudit(rule.ID, operatorID, "update", &before, &rule)
		customdiscount.InvalidateRuleCache()
		common.ApiSuccess(c, rule)
		return
	}
	rule.CreatedBy = operatorID
	rule.CreatedAt = now
	rule.UpdatedAt = now
	if err := model.DB.Create(&rule).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	writeDiscountAudit(rule.ID, operatorID, "create", nil, &rule)
	customdiscount.InvalidateRuleCache()
	common.ApiSuccess(c, rule)
}

func DeleteDiscountRule(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid discount rule id")
		return
	}
	var existing customstore.CustomDiscountRule
	if err := model.DB.First(&existing, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	if err := model.DB.Delete(&customstore.CustomDiscountRule{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	writeDiscountAudit(id, c.GetInt("id"), "delete", &existing, nil)
	customdiscount.InvalidateRuleCache()
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func ListDiscountAudit(c *gin.Context) {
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
	query := model.DB.Model(&customstore.CustomDiscountAudit{})
	if ruleID := strings.TrimSpace(c.Query("rule_id")); ruleID != "" {
		if id, err := strconv.Atoi(ruleID); err == nil && id > 0 {
			query = query.Where("rule_id = ?", id)
		}
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	items := make([]customstore.CustomDiscountAudit, 0)
	if err := query.Order("id DESC").Limit(limit).Offset(offset).Find(&items).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": items, "total": total, "limit": limit, "offset": offset})
}

func QuoteDiscount(c *gin.Context) {
	var body struct {
		UserID     int     `json:"user_id"`
		UserGroup  string  `json:"user_group"`
		UsingGroup string  `json:"using_group"`
		Scene      string  `json:"scene"`
		Model      string  `json:"model"`
		Amount     float64 `json:"amount"`
	}
	if err := c.ShouldBindJSON(&body); err != nil {
		common.ApiErrorMsg(c, "invalid quote payload")
		return
	}
	scene := strings.ToLower(strings.TrimSpace(body.Scene))
	if scene == "" {
		scene = customdiscount.SceneConsume
	}
	resolution := customdiscount.Resolve(body.UserID, body.UserGroup, scene, body.Model, time.Now())
	response := gin.H{
		"rule":       resolution,
		"multiplier": resolution.Multiplier,
	}
	if scene == customdiscount.SceneConsume {
		usingGroup := strings.TrimSpace(body.UsingGroup)
		if usingGroup == "" {
			usingGroup = strings.TrimSpace(body.UserGroup)
		}
		baseRatio := 1.0
		if usingGroup != "" {
			if special, ok := ratio_setting.GetGroupGroupRatio(body.UserGroup, usingGroup); ok {
				baseRatio = special
			} else {
				baseRatio = ratio_setting.GetGroupRatio(usingGroup)
			}
		}
		response["base_group_ratio"] = baseRatio
		response["effective_group_ratio"] = baseRatio * resolution.Multiplier
	} else if body.Amount > 0 {
		discounted := math.Round(body.Amount*resolution.Multiplier*100) / 100
		response["amount"] = body.Amount
		response["discounted_amount"] = discounted
	}
	common.ApiSuccess(c, response)
}
