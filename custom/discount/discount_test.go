package discount

import (
	"fmt"
	"testing"
	"time"

	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupDiscountTest(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("file:custom_discount_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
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

func TestResolveConsumePrecedenceAndModelPattern(t *testing.T) {
	db := setupDiscountTest(t)
	require.NoError(t, db.Create(&customstore.CustomDiscountRule{
		Name:         "vip models",
		TargetType:   "user_group",
		TargetValue:  "vip",
		Scene:        SceneConsume,
		ModelPattern: "gpt-*",
		Multiplier:   0.8,
		Priority:     100,
		Enabled:      true,
	}).Error)
	require.NoError(t, db.Create(&customstore.CustomDiscountRule{
		Name:         "vip user special",
		TargetType:   "user",
		TargetValue:  "77",
		Scene:        SceneConsume,
		ModelPattern: "gpt-4*",
		Multiplier:   0.7,
		Priority:     100,
		Enabled:      true,
	}).Error)
	InvalidateRuleCache()

	// A user rule beats a group rule with equal priority.
	resolution := Resolve(77, "vip", SceneConsume, "gpt-4o", time.Now())
	assert.InDelta(t, 0.7, resolution.Multiplier, 0.0001)
	assert.Equal(t, "vip user special", resolution.RuleName)

	// Another VIP user only matches the group wildcard rule.
	other := Resolve(88, "vip", SceneConsume, "gpt-4o", time.Now())
	assert.InDelta(t, 0.8, other.Multiplier, 0.0001)
	assert.Equal(t, "vip models", other.RuleName)

	// A non-matching model falls back to no discount.
	none := Resolve(88, "vip", SceneConsume, "claude-3", time.Now())
	assert.Equal(t, 1.0, none.Multiplier)
	assert.Zero(t, none.RuleID)
}

func TestResolveScenesAndEffectiveWindow(t *testing.T) {
	db := setupDiscountTest(t)
	now := time.Now().Unix()
	require.NoError(t, db.Create(&customstore.CustomDiscountRule{
		Name:         "expired",
		TargetType:   "user_group",
		TargetValue:  "vip",
		Scene:        SceneAll,
		ModelPattern: "*",
		Multiplier:   0.5,
		Priority:     1000,
		Enabled:      true,
		EffectiveTo:  now - 60,
	}).Error)
	require.NoError(t, db.Create(&customstore.CustomDiscountRule{
		Name:          "vip topup",
		TargetType:    "user_group",
		TargetValue:   "vip",
		Scene:         SceneTopup,
		ModelPattern:  "*",
		Multiplier:    0.9,
		Priority:      100,
		Enabled:       true,
		EffectiveFrom: now - 60,
		EffectiveTo:   now + 3600,
	}).Error)
	InvalidateRuleCache()

	assert.Equal(t, 0.9, ResolveTopupMultiplier(1, "vip", 100))
	assert.Equal(t, 1.0, ResolveConsumeMultiplier(1, "vip", "gpt-4o"), "expired all-scene rule must not apply")
	assert.Equal(t, 1.0, ResolveSubscriptionMultiplier(1, "vip", 100))
}

func TestResolveDisabledSettingReturnsOne(t *testing.T) {
	setupDiscountTest(t)
	require.NoError(t, customsettings.Update(map[string]string{customsettings.DiscountEnabled: "false"}))
	assert.Equal(t, 1.0, ResolveConsumeMultiplier(1, "default", "any"))
}
