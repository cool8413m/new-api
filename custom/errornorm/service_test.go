package errornorm

import (
	"testing"

	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupErrorNormDB(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open("file:custom_errornorm_test?mode=memory&cache=shared"), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	require.NoError(t, err)
	require.NoError(t, customstore.Migrate(db))
	previous := model.DB
	model.DB = db
	customsettings.Invalidate()
	InvalidateRuleCache()
	t.Cleanup(func() {
		model.DB = previous
		customsettings.Invalidate()
		InvalidateRuleCache()
	})
	return db
}

func TestNormalizeBuiltinChineseAndUnknownErrors(t *testing.T) {
	setupErrorNormDB(t)

	quota := Normalize(Input{Message: "账户余额不足，请联系充值", StatusCode: 400})
	assert.Equal(t, CodeInsufficientQuota, quota.Code)
	assert.True(t, quota.Retryable)
	assert.NotContains(t, quota.Message, "充值")
	assert.NotContains(t, quota.Message, "余额")

	content := Normalize(Input{Message: "内容违规，涉及敏感信息", StatusCode: 400})
	assert.Equal(t, CodeContentPolicy, content.Code)

	unknown := Normalize(Input{
		Code:       "vendor_x",
		Message:    "SomePlatform 返回了一段新的中文错误：神秘故障",
		StatusCode: 418,
	})
	assert.Equal(t, CodeUnknown, unknown.Code)
	assert.NotContains(t, unknown.Message, "SomePlatform")
	assert.NotContains(t, unknown.Message, "神秘故障")
}

func TestNormalizeUsesCustomRuleByScopeAndInvalidatesCache(t *testing.T) {
	db := setupErrorNormDB(t)
	require.NoError(t, db.Create(&customstore.CustomErrorRule{
		Name:       "vendor specific",
		Scope:      "plugin",
		ScopeValue: "demo-plugin",
		MatchType:  "keyword",
		MatchValue: "new vendor wording\n神秘代码",
		TargetCode: CodeInvalidInput,
		Priority:   10,
		Enabled:    true,
	}).Error)
	InvalidateRuleCache()

	result := Normalize(Input{
		PluginKey:  "demo-plugin",
		Message:    "SomePlatform new vendor wording happened",
		StatusCode: 500,
	})
	assert.Equal(t, CodeInvalidInput, result.Code)

	other := Normalize(Input{
		PluginKey: "another-plugin",
		Message:   "new vendor wording happened",
	})
	assert.NotEqual(t, CodeInvalidInput, other.Code)
}

func TestPublicTaskFailReasonLocalizesAndKeepsRawAdministrative(t *testing.T) {
	db := setupErrorNormDB(t)
	task := &model.Task{
		TaskID:     "task_test_1",
		Platform:   "demo",
		ChannelId:  7,
		Status:     model.TaskStatusFailure,
		FailReason: "积分不足，SomePlatform 拒绝了请求",
	}
	result := ApplyTaskFailure(task, "", task.FailReason, 0)
	require.Equal(t, CodeInsufficientQuota, result.Code)
	task.FailReason = result.Message

	var stored customstore.CustomTaskFailure
	require.NoError(t, db.Where("task_id = ?", task.TaskID).First(&stored).Error)
	assert.Equal(t, "积分不足，SomePlatform 拒绝了请求", stored.RawMessage)
	assert.Equal(t, CodeInsufficientQuota, stored.NormalizedCode)

	localized := PublicTaskFailReason(nil, task)
	assert.Equal(t, LocalizedMessage(CodeInsufficientQuota, "en"), localized)
	assert.NotContains(t, localized, "SomePlatform")
}
