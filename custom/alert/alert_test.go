package alert

import (
	"context"
	"fmt"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupAlertTest(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("file:custom_alert_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	require.NoError(t, err)
	require.NoError(t, customstore.Migrate(db))
	previous := model.DB
	previousSecret := common.CryptoSecret
	model.DB = db
	common.CryptoSecret = "alert-test-secret"
	customsettings.Invalidate()
	t.Cleanup(func() {
		model.DB = previous
		common.CryptoSecret = previousSecret
		customsettings.Invalidate()
	})
	return db
}

func TestAlertSecretRoundTrip(t *testing.T) {
	previous := common.CryptoSecret
	common.CryptoSecret = "alert-secret"
	t.Cleanup(func() { common.CryptoSecret = previous })
	encrypted, err := EncryptSecret("token-value")
	require.NoError(t, err)
	assert.NotEqual(t, "token-value", encrypted)
	decrypted, err := DecryptSecret(encrypted)
	require.NoError(t, err)
	assert.Equal(t, "token-value", decrypted)
}

func TestAlertEvaluateFiresAndResolves(t *testing.T) {
	db := setupAlertTest(t)
	require.NoError(t, db.Create(&customstore.CustomAlertRule{
		Name:      "files threshold",
		Metric:    "storage.assets",
		Operator:  "gt",
		Threshold: 0,
		Severity:  "warning",
		Enabled:   true,
		CreatedAt: common.GetTimestamp(),
		UpdatedAt: common.GetTimestamp(),
	}).Error)
	require.NoError(t, Evaluate(context.Background()))

	// no assets yet: no active event
	var count int64
	require.NoError(t, db.Model(&customstore.CustomAlertEvent{}).Where("status = ?", "firing").Count(&count).Error)
	assert.Zero(t, count)

	require.NoError(t, db.Create(&customstore.CustomFileAsset{
		Direction: "output",
		Status:    "stored",
		Size:      10,
		ObjectKey: "outputs/test",
		CreatedAt: common.GetTimestamp(),
		UpdatedAt: common.GetTimestamp(),
	}).Error)
	require.NoError(t, Evaluate(context.Background()))
	require.NoError(t, db.Model(&customstore.CustomAlertEvent{}).Where("status = ?", "firing").Count(&count).Error)
	assert.EqualValues(t, 1, count)

	var event customstore.CustomAlertEvent
	require.NoError(t, db.Where("status = ?", "firing").First(&event).Error)
	assert.Equal(t, "warning", event.Severity)
	assert.Greater(t, event.Value, float64(0))

	// Remove the condition and verify the active alert resolves.
	require.NoError(t, db.Where("1 = 1").Delete(&customstore.CustomFileAsset{}).Error)
	// The monitor counts stored assets regardless of status; keep the row but
	// remove it from count by deleting it above. SQLite keeps no rows now.
	require.NoError(t, Evaluate(context.Background()))
	var resolved customstore.CustomAlertEvent
	require.NoError(t, db.First(&resolved, event.ID).Error)
	assert.Equal(t, "resolved", resolved.Status)
	assert.NotZero(t, resolved.ResolvedAt)
}
