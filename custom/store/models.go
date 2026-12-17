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

type CustomDiscountRule struct {
	ID            int     `gorm:"primaryKey" json:"id"`
	Name          string  `gorm:"type:varchar(128);not null;default:''" json:"name"`
	TargetType    string  `gorm:"type:varchar(16);not null;index;default:'user'" json:"target_type"`
	TargetValue   string  `gorm:"type:varchar(128);not null;index;default:''" json:"target_value"`
	Scene         string  `gorm:"type:varchar(16);not null;index;default:'consume'" json:"scene"`
	ModelPattern  string  `gorm:"type:varchar(191);not null;default:'*'" json:"model_pattern"`
	Multiplier    float64 `gorm:"not null;default:1" json:"multiplier"`
	EffectiveFrom int64   `gorm:"bigint;not null;default:0" json:"effective_from"`
	EffectiveTo   int64   `gorm:"bigint;not null;default:0" json:"effective_to"`
	Priority      int     `gorm:"not null;default:100" json:"priority"`
	Enabled       bool    `gorm:"not null;index" json:"enabled"`
	Remark        string  `gorm:"type:varchar(500);not null;default:''" json:"remark"`
	CreatedBy     int     `gorm:"not null;default:0" json:"created_by"`
	CreatedAt     int64   `gorm:"bigint;index" json:"created_at"`
	UpdatedAt     int64   `gorm:"bigint" json:"updated_at"`
}

type CustomDiscountAudit struct {
	ID         int    `gorm:"primaryKey" json:"id"`
	RuleID     int    `gorm:"index" json:"rule_id"`
	OperatorID int    `gorm:"not null;default:0" json:"operator_id"`
	Action     string `gorm:"type:varchar(16);not null;index" json:"action"`
	BeforeJSON string `gorm:"type:text" json:"before_json"`
	AfterJSON  string `gorm:"type:text" json:"after_json"`
	CreatedAt  int64  `gorm:"bigint;index" json:"created_at"`
}

type CustomAlertRule struct {
	ID              int     `gorm:"primaryKey" json:"id"`
	Name            string  `gorm:"type:varchar(128);not null;default:''" json:"name"`
	Metric          string  `gorm:"type:varchar(64);not null;index" json:"metric"`
	Operator        string  `gorm:"type:varchar(8);not null;default:'gt'" json:"operator"`
	Threshold       float64 `gorm:"not null;default:0" json:"threshold"`
	WindowSeconds   int     `gorm:"not null;default:0" json:"window_seconds"`
	DurationSeconds int     `gorm:"not null;default:0" json:"duration_seconds"`
	Severity        string  `gorm:"type:varchar(16);not null;default:'warning'" json:"severity"`
	Enabled         bool    `gorm:"not null;index" json:"enabled"`
	SilenceUntil    int64   `gorm:"bigint;not null;default:0" json:"silence_until"`
	PendingSince    int64   `gorm:"bigint;not null;default:0" json:"pending_since"`
	CreatedAt       int64   `gorm:"bigint;index" json:"created_at"`
	UpdatedAt       int64   `gorm:"bigint" json:"updated_at"`
}

type CustomAlertEvent struct {
	ID              int     `gorm:"primaryKey" json:"id"`
	RuleID          int     `gorm:"index" json:"rule_id"`
	RuleName        string  `gorm:"type:varchar(128);not null;default:''" json:"rule_name"`
	Metric          string  `gorm:"type:varchar(64);not null;default:''" json:"metric"`
	Severity        string  `gorm:"type:varchar(16);not null;default:'warning';index" json:"severity"`
	Status          string  `gorm:"type:varchar(16);not null;default:'firing';index" json:"status"`
	Value           float64 `gorm:"not null;default:0" json:"value"`
	Threshold       float64 `gorm:"not null;default:0" json:"threshold"`
	Message         string  `gorm:"type:text" json:"message"`
	StartedAt       int64   `gorm:"bigint;index" json:"started_at"`
	LastEvaluatedAt int64   `gorm:"bigint" json:"last_evaluated_at"`
	LastNotifiedAt  int64   `gorm:"bigint" json:"last_notified_at"`
	ResolvedAt      int64   `gorm:"bigint;index" json:"resolved_at"`
	AckedAt         int64   `gorm:"bigint" json:"acked_at"`
	AckedBy         int     `gorm:"not null;default:0" json:"acked_by"`
	CreatedAt       int64   `gorm:"bigint;index" json:"created_at"`
	UpdatedAt       int64   `gorm:"bigint" json:"updated_at"`
}

type CustomAlertChannel struct {
	ID             int    `gorm:"primaryKey" json:"id"`
	Name           string `gorm:"type:varchar(128);not null;default:''" json:"name"`
	Type           string `gorm:"type:varchar(16);not null;index" json:"type"`
	Enabled        bool   `gorm:"not null;index" json:"enabled"`
	Email          string `gorm:"type:varchar(255);not null;default:''" json:"email"`
	WebhookURL     string `gorm:"type:varchar(512);not null;default:''" json:"webhook_url"`
	WebhookSecret  string `gorm:"type:text;not null;default:''" json:"-"`
	BarkURL        string `gorm:"type:varchar(512);not null;default:''" json:"bark_url"`
	GotifyURL      string `gorm:"type:varchar(512);not null;default:''" json:"gotify_url"`
	GotifyToken    string `gorm:"type:text;not null;default:''" json:"-"`
	GotifyPriority int    `gorm:"not null;default:5" json:"gotify_priority"`
	CreatedAt      int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt      int64  `gorm:"bigint" json:"updated_at"`
}

type CustomQueuePriorityRule struct {
	ID         int    `gorm:"primaryKey" json:"id"`
	Name       string `gorm:"type:varchar(128);not null;default:''" json:"name"`
	MatchType  string `gorm:"type:varchar(32);not null;default:'default'" json:"match_type"`
	MatchValue string `gorm:"type:varchar(191);not null;default:''" json:"match_value"`
	Priority   int    `gorm:"not null;default:100" json:"priority"`
	Enabled    bool   `gorm:"not null;index" json:"enabled"`
	CreatedAt  int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt  int64  `gorm:"bigint" json:"updated_at"`
}

type CustomTaskQueueState struct {
	ID             int    `gorm:"primaryKey" json:"id"`
	TaskID         string `gorm:"type:varchar(191);index" json:"task_id"`
	Platform       string `gorm:"type:varchar(64);index" json:"platform"`
	ManualPriority *int   `json:"manual_priority"`
	LastPolledAt   int64  `gorm:"bigint;index" json:"last_polled_at"`
	PollCount      int    `gorm:"not null;default:0" json:"poll_count"`
	CreatedAt      int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt      int64  `gorm:"bigint" json:"updated_at"`
}

type CustomQueueLease struct {
	ShardID     int    `gorm:"primaryKey" json:"shard_id"`
	Owner       string `gorm:"type:varchar(191);not null;default:''" json:"owner"`
	LockedUntil int64  `gorm:"bigint;index" json:"locked_until"`
	UpdatedAt   int64  `gorm:"bigint" json:"updated_at"`
}

type CustomStorageBackend struct {
	ID                int    `gorm:"primaryKey" json:"id"`
	Name              string `gorm:"type:varchar(128);not null;index" json:"name"`
	Provider          string `gorm:"type:varchar(32);not null;default:'s3'" json:"provider"`
	RegionLabel       string `gorm:"type:varchar(32);not null;default:'default'" json:"region_label"`
	Endpoint          string `gorm:"type:varchar(512);not null" json:"endpoint"`
	Bucket            string `gorm:"type:varchar(191);not null" json:"bucket"`
	Region            string `gorm:"type:varchar(128);not null;default:'us-east-1'" json:"region"`
	Prefix            string `gorm:"type:varchar(255);not null;default:''" json:"prefix"`
	AccessKey         string `gorm:"type:text;not null;default:''" json:"-"`
	SecretKey         string `gorm:"type:text;not null;default:''" json:"-"`
	PublicBaseURL     string `gorm:"type:varchar(512);not null;default:''" json:"public_base_url"`
	PathStyle         bool   `gorm:"not null" json:"path_style"`
	PresignTTLSeconds int    `gorm:"not null;default:900" json:"presign_ttl_seconds"`
	Enabled           bool   `gorm:"not null;index" json:"enabled"`
	CreatedAt         int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt         int64  `gorm:"bigint" json:"updated_at"`
}

type CustomStorageRoute struct {
	ID         int    `gorm:"primaryKey" json:"id"`
	Name       string `gorm:"type:varchar(128);not null;default:''" json:"name"`
	MatchType  string `gorm:"type:varchar(32);not null;default:'default'" json:"match_type"`
	MatchValue string `gorm:"type:varchar(191);not null;default:''" json:"match_value"`
	BackendID  int    `gorm:"not null;index" json:"backend_id"`
	Priority   int    `gorm:"not null;default:100;index" json:"priority"`
	Enabled    bool   `gorm:"not null;index" json:"enabled"`
	CreatedAt  int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt  int64  `gorm:"bigint" json:"updated_at"`
}

type CustomFileAsset struct {
	ID          int    `gorm:"primaryKey" json:"id"`
	UserID      int    `gorm:"index" json:"user_id"`
	RequestID   string `gorm:"type:varchar(191);index" json:"request_id"`
	TaskID      string `gorm:"type:varchar(191);index" json:"task_id"`
	Direction   string `gorm:"type:varchar(16);not null;default:'output';index" json:"direction"`
	ChannelID   int    `gorm:"index" json:"channel_id"`
	ChannelType int    `gorm:"index" json:"channel_type"`
	PluginKey   string `gorm:"type:varchar(128);index" json:"plugin_key"`
	ModelName   string `gorm:"type:varchar(191);index" json:"model_name"`
	ArtifactKey string `gorm:"type:varchar(128);index" json:"artifact_key"`
	BackendID   int    `gorm:"index" json:"backend_id"`
	Bucket      string `gorm:"type:varchar(191)" json:"bucket"`
	ObjectKey   string `gorm:"type:varchar(512);index" json:"object_key"`
	MimeType    string `gorm:"type:varchar(128)" json:"mime_type"`
	Size        int64  `gorm:"bigint" json:"size"`
	SHA256      string `gorm:"type:varchar(64);index" json:"sha256"`
	SourceType  string `gorm:"type:varchar(32);index" json:"source_type"`
	SourceURL   string `gorm:"type:text" json:"-"`
	Status      string `gorm:"type:varchar(32);not null;default:'pending';index" json:"status"`
	Error       string `gorm:"type:text" json:"error"`
	CreatedAt   int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt   int64  `gorm:"bigint" json:"updated_at"`
}

type CustomFileTransferJob struct {
	ID          int    `gorm:"primaryKey" json:"id"`
	TaskID      string `gorm:"type:varchar(191);index" json:"task_id"`
	AssetID     int    `gorm:"index" json:"asset_id"`
	Operation   string `gorm:"type:varchar(32);not null;default:'persist_task_output'" json:"operation"`
	Status      string `gorm:"type:varchar(32);not null;default:'pending';index" json:"status"`
	Attempts    int    `gorm:"not null;default:0" json:"attempts"`
	MaxAttempts int    `gorm:"not null;default:3" json:"max_attempts"`
	NextRetryAt int64  `gorm:"bigint;index" json:"next_retry_at"`
	LastError   string `gorm:"type:text" json:"last_error"`
	CreatedAt   int64  `gorm:"bigint;index" json:"created_at"`
	UpdatedAt   int64  `gorm:"bigint" json:"updated_at"`
}

// Migrate creates and updates custom tables. It is called from the upstream
// migration path under the existing single-master migration lock.
func Migrate(db *gorm.DB) error {
	if db == nil {
		return nil
	}
	return db.AutoMigrate(
		&CustomSetting{},
		&CustomErrorRule{},
		&CustomTaskFailure{},
		&CustomStorageBackend{},
		&CustomStorageRoute{},
		&CustomFileAsset{},
		&CustomFileTransferJob{},
		&CustomQueuePriorityRule{},
		&CustomTaskQueueState{},
		&CustomQueueLease{},
		&CustomAlertRule{},
		&CustomAlertEvent{},
		&CustomAlertChannel{},
		&CustomDiscountRule{},
		&CustomDiscountAudit{},
	)
}
