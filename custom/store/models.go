package store

import (
	"gorm.io/gorm"
)

// CustomSetting stores extension configuration without touching upstream
// options. Struct naming keeps the default table name custom_settings and lets
// GORM naming strategies (including test table prefixes) apply normally.
type CustomSetting struct {
	Key       string `gorm:"primaryKey;type:varchar(128)" json:"key"`
	Value     string `gorm:"type:text" json:"value"`
	UpdatedAt int64  `gorm:"bigint" json:"updated_at"`
}

// CustomErrorRule maps an upstream task failure into the gateway's own error catalog.
type CustomErrorRule struct {
	ID               int    `gorm:"primaryKey" json:"id"`
	Name             string `gorm:"type:varchar(128);not null;default:''" json:"name"`
	Scope            string `gorm:"type:varchar(32);index;not null;default:'global'" json:"scope"`
	ScopeValue       string `gorm:"type:varchar(128);index;not null;default:''" json:"scope_value"`
	MatchType        string `gorm:"type:varchar(32);not null;default:'keyword'" json:"match_type"`
	MatchValue       string `gorm:"type:text;not null" json:"match_value"`
	TargetCode       string `gorm:"type:varchar(64);index;not null" json:"target_code"`
	TargetMessageKey string `gorm:"type:varchar(128);not null;default:''" json:"target_message_key"`
	Priority         int    `gorm:"not null;default:100;index" json:"priority"`
	Enabled          bool   `gorm:"not null;index" json:"enabled"`
	CreatedAt        int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt        int64  `gorm:"bigint" json:"updated_at"`
}

// CustomTaskFailure keeps the admin-only raw upstream failure plus the normalized code.
type CustomTaskFailure struct {
	ID             int    `gorm:"primaryKey" json:"id"`
	TaskID         string `gorm:"type:varchar(191);index" json:"task_id"`
	Platform       string `gorm:"type:varchar(64);index" json:"platform"`
	ChannelID      int    `gorm:"index" json:"channel_id"`
	PluginKey      string `gorm:"type:varchar(128);index" json:"plugin_key"`
	ModelName      string `gorm:"type:varchar(191)" json:"model_name"`
	RawCode        string `gorm:"type:varchar(128);index" json:"raw_code"`
	RawMessage     string `gorm:"type:text" json:"raw_message"`
	NormalizedCode string `gorm:"type:varchar(64);index" json:"normalized_code"`
	CreatedAt      int64  `gorm:"bigint;index" json:"created_at"`
}

// Migrate creates and updates custom tables. It is called from the upstream
// migration path under the existing single-master migration lock.
func Migrate(db *gorm.DB) error {
	if db == nil {
		return nil
	}
	return db.AutoMigrate(&CustomSetting{}, &CustomErrorRule{}, &CustomTaskFailure{})
}
