package custom

import (
	"fmt"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupSessionSecretTest(t *testing.T) *gorm.DB {
	t.Helper()
	db, err := gorm.Open(sqlite.Open(fmt.Sprintf("file:custom_session_secret_%d?mode=memory&cache=shared", time.Now().UnixNano())), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	require.NoError(t, err)
	require.NoError(t, customstore.Migrate(db))
	previousDB := model.DB
	previousSessionSecret, previousCryptoSecret := common.SessionSecret, common.CryptoSecret
	model.DB = db
	t.Cleanup(func() {
		model.DB = previousDB
		common.SessionSecret, common.CryptoSecret = previousSessionSecret, previousCryptoSecret
	})
	return db
}

func TestPersistentAuthSessionSecretSurvivesRestart(t *testing.T) {
	db := setupSessionSecretTest(t)
	t.Setenv("SESSION_SECRET", "")
	t.Setenv("CRYPTO_SECRET", "")
	common.SessionSecret = "temporary-session-secret"
	common.CryptoSecret = "temporary-crypto-secret"

	initPersistentSessionSecret()
	first := common.SessionSecret
	require.NotEmpty(t, first)
	assert.Equal(t, first, common.CryptoSecret)

	common.SessionSecret = "another-temporary-secret"
	common.CryptoSecret = "another-temporary-crypto"
	initPersistentSessionSecret()
	assert.Equal(t, first, common.SessionSecret)
	assert.Equal(t, first, common.CryptoSecret)

	var stored customstore.CustomSetting
	require.NoError(t, db.Where("key = ?", authSessionSecretSettingKey).First(&stored).Error)
	assert.Equal(t, first, stored.Value)
}

func TestPersistentAuthSessionSecretRespectsConfiguredSecret(t *testing.T) {
	db := setupSessionSecretTest(t)
	t.Setenv("SESSION_SECRET", "configured-session-secret")
	t.Setenv("CRYPTO_SECRET", "")

	common.SessionSecret = "configured-session-secret"
	common.CryptoSecret = "configured-crypto-secret"
	initPersistentSessionSecret()
	assert.Equal(t, "configured-session-secret", common.SessionSecret)
	assert.Equal(t, "configured-crypto-secret", common.CryptoSecret)

	var count int64
	require.NoError(t, db.Model(&customstore.CustomSetting{}).Where("key = ?", authSessionSecretSettingKey).Count(&count).Error)
	assert.Zero(t, count)
}
