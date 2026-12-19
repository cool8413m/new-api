package custom

import (
	"errors"
	"os"
	"strings"

	"github.com/QuantumNous/new-api/common"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const authSessionSecretSettingKey = "auth.session_secret"

// initPersistentSessionSecret keeps signing keys stable across restarts when
// SESSION_SECRET is not provided in the environment. The secret lives in the
// existing custom_settings table so all nodes share the same value without a
// schema migration.
func initPersistentSessionSecret() {
	if strings.TrimSpace(os.Getenv("SESSION_SECRET")) != "" || model.DB == nil {
		return
	}
	secret, err := loadOrCreateAuthSessionSecret(model.DB)
	if err != nil {
		common.SysError(common.LogText("failed to load persistent auth session secret: %s", err.Error()))
		return
	}
	common.SessionSecret = secret
	if strings.TrimSpace(os.Getenv("CRYPTO_SECRET")) == "" {
		common.CryptoSecret = secret
	}
}

func loadOrCreateAuthSessionSecret(db *gorm.DB) (string, error) {
	var stored customstore.CustomSetting
	err := db.Where("key = ?", authSessionSecretSettingKey).First(&stored).Error
	if err == nil && strings.TrimSpace(stored.Value) != "" {
		return stored.Value, nil
	}
	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		return "", err
	}

	secret, err := common.GenerateRandomCharsKey(64)
	if err != nil {
		return "", err
	}
	row := customstore.CustomSetting{
		Key:       authSessionSecretSettingKey,
		Value:     secret,
		UpdatedAt: common.GetTimestamp(),
	}
	if err := db.Clauses(clause.OnConflict{DoNothing: true}).Create(&row).Error; err != nil {
		return "", err
	}
	if err := db.Where("key = ?", authSessionSecretSettingKey).First(&stored).Error; err != nil {
		return "", err
	}
	if strings.TrimSpace(stored.Value) == "" {
		return "", errors.New("persisted auth session secret is empty")
	}
	return stored.Value, nil
}
