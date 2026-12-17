package settings

import (
	"errors"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"gorm.io/gorm"
)

const (
	ErrorNormalizationEnabled = "error_normalization.enabled"
	RoutingExcludeTried       = "routing.exclude_tried_channels"
	RoutingHealthEnabled      = "routing.health_enabled"
	RoutingFailureThreshold   = "routing.health_failure_threshold"
	RoutingCooldownSeconds    = "routing.health_cooldown_seconds"
	ResponseProjectionStrict  = "response_projection.strict"
	RoutingPriorityEnabled    = "routing.priority_override_enabled"
	FileStorageEnabled        = "file_storage.enabled"
	InputTransferEnabled      = "file_storage.input_transfer_enabled"
	OutputTransferEnabled     = "file_storage.output_transfer_enabled"
	FileStorageMaxFileMB      = "file_storage.max_file_mb"
	QueueRunnerEnabled        = "queue.custom_runner_enabled"
	QueueShards               = "queue.shards"
	QueueBatchSize            = "queue.batch_size"
	QueuePollIntervalSeconds  = "queue.poll_interval_seconds"
	QueueLeaseSeconds         = "queue.lease_seconds"
	QueueDefaultPriority      = "queue.default_priority"
	QueueAgingIntervalSeconds = "queue.aging_interval_seconds"
	AlertEnabled              = "alert.enabled"
	AlertEvalIntervalSeconds  = "alert.eval_interval_seconds"
	AlertRepeatIntervalSec    = "alert.repeat_interval_seconds"
	MetricsToken              = "metrics.token"
	DiscountEnabled           = "discount.enabled"
)

var defaults = map[string]string{
	ErrorNormalizationEnabled: "true",
	RoutingExcludeTried:       "true",
	RoutingHealthEnabled:      "true",
	RoutingFailureThreshold:   "3",
	RoutingCooldownSeconds:    "30",
	ResponseProjectionStrict:  "true",
	RoutingPriorityEnabled:    "true",
	FileStorageEnabled:        "true",
	InputTransferEnabled:      "true",
	OutputTransferEnabled:     "true",
	FileStorageMaxFileMB:      "256",
	QueueRunnerEnabled:        "true",
	QueueShards:               "4",
	QueueBatchSize:            "100",
	QueuePollIntervalSeconds:  "15",
	QueueLeaseSeconds:         "300",
	QueueDefaultPriority:      "100",
	QueueAgingIntervalSeconds: "300",
	AlertEnabled:              "true",
	AlertEvalIntervalSeconds:  "30",
	AlertRepeatIntervalSec:    "3600",
	MetricsToken:              "",
	DiscountEnabled:           "true",
}

var descriptions = map[string]string{
	ErrorNormalizationEnabled: "Normalize upstream task failures into gateway error codes and user-safe messages",
	RoutingExcludeTried:       "Exclude channels that already failed in the current request from subsequent retries",
	RoutingHealthEnabled:      "Skip channels in a short health cooldown before auto-disable kicks in",
	RoutingFailureThreshold:   "Consecutive failures before a channel enters health cooldown",
	RoutingCooldownSeconds:    "Seconds a failing channel remains in cooldown before a half-open probe",
	ResponseProjectionStrict:  "Hide internal platform, channel and raw provider payload fields from user task responses",
	RoutingPriorityEnabled:    "Allow administrators to edit channel routing priority metadata from custom console",
	FileStorageEnabled:        "Enable platform object storage integration",
	InputTransferEnabled:      "Copy incoming request media files into platform object storage",
	OutputTransferEnabled:     "Persist generated task artifacts into platform object storage",
	FileStorageMaxFileMB:      "Maximum size in MiB for one stored input or output file",
	QueueRunnerEnabled:        "Use the sharded custom async-task poller instead of the upstream single poller",
	QueueShards:               "Number of shards for parallel async-task polling",
	QueueBatchSize:            "Maximum number of tasks one shard polls per pass",
	QueuePollIntervalSeconds:  "Idle interval between shard polling passes",
	QueueLeaseSeconds:         "Shard lease duration for multi-node failover",
	QueueDefaultPriority:      "Default polling priority when no rule matches",
	QueueAgingIntervalSeconds: "Seconds of waiting that add one priority point; 0 disables aging",
	AlertEnabled:              "Enable background alert rule evaluation",
	AlertEvalIntervalSeconds:  "Seconds between alert evaluation passes",
	AlertRepeatIntervalSec:    "Seconds before an unresolved firing alert is notified again",
	MetricsToken:              "Optional bearer token required by GET /custom/metrics",
	DiscountEnabled:           "Enable customer-level discount rules",
}

var (
	mu         sync.RWMutex
	cache      map[string]string
	cacheAt    time.Time
	refreshing sync.Mutex
)

const cacheTTL = 10 * time.Second

func NormalizeKey(key string) (string, bool) {
	key = strings.TrimSpace(key)
	if _, ok := defaults[key]; !ok {
		return "", false
	}
	return key, true
}

func loadCache(force bool) map[string]string {
	mu.RLock()
	now := time.Now()
	if !force && cache != nil && now.Sub(cacheAt) < cacheTTL {
		out := make(map[string]string, len(cache))
		for k, v := range cache {
			out[k] = v
		}
		mu.RUnlock()
		return out
	}
	mu.RUnlock()

	refreshing.Lock()
	defer refreshing.Unlock()

	mu.RLock()
	if !force && cache != nil && time.Since(cacheAt) < cacheTTL {
		out := make(map[string]string, len(cache))
		for k, v := range cache {
			out[k] = v
		}
		mu.RUnlock()
		return out
	}
	mu.RUnlock()

	values := make(map[string]string, len(defaults))
	for k, v := range defaults {
		values[k] = v
	}
	if model.DB != nil {
		var rows []customstore.CustomSetting
		if err := model.DB.Find(&rows).Error; err == nil {
			for _, row := range rows {
				if _, ok := defaults[row.Key]; ok {
					values[row.Key] = row.Value
				}
			}
		}
	}
	mu.Lock()
	cache = values
	cacheAt = time.Now()
	out := make(map[string]string, len(values))
	for k, v := range values {
		out[k] = v
	}
	mu.Unlock()
	return out
}

func Invalidate() {
	mu.Lock()
	cache = nil
	cacheAt = time.Time{}
	mu.Unlock()
}

func Get(key string) string {
	values := loadCache(false)
	return values[key]
}

func GetBool(key string) bool {
	value, err := strconv.ParseBool(strings.TrimSpace(Get(key)))
	if err != nil {
		return defaults[key] == "true"
	}
	return value
}

func GetInt(key string, fallback int) int {
	value, err := strconv.Atoi(strings.TrimSpace(Get(key)))
	if err != nil {
		return fallback
	}
	return value
}

type Entry struct {
	Key         string `json:"key"`
	Value       string `json:"value"`
	Default     string `json:"default"`
	Description string `json:"description"`
}

func All() []Entry {
	values := loadCache(false)
	keys := make([]string, 0, len(defaults))
	for key := range defaults {
		keys = append(keys, key)
	}
	// Keep deterministic order; this list is small.
	for i := 0; i < len(keys); i++ {
		for j := i + 1; j < len(keys); j++ {
			if keys[j] < keys[i] {
				keys[i], keys[j] = keys[j], keys[i]
			}
		}
	}
	out := make([]Entry, 0, len(keys))
	for _, key := range keys {
		out = append(out, Entry{
			Key:         key,
			Value:       values[key],
			Default:     defaults[key],
			Description: descriptions[key],
		})
	}
	return out
}

func Update(values map[string]string) error {
	if len(values) == 0 {
		return errors.New("no settings provided")
	}
	now := common.GetTimestamp()
	rows := make([]customstore.CustomSetting, 0, len(values))
	for rawKey, value := range values {
		key, ok := NormalizeKey(rawKey)
		if !ok {
			return errors.New("unknown setting: " + rawKey)
		}
		value = strings.TrimSpace(value)
		if err := validateValue(key, value); err != nil {
			return err
		}
		rows = append(rows, customstore.CustomSetting{Key: key, Value: value, UpdatedAt: now})
	}
	if model.DB == nil {
		return errors.New("database unavailable")
	}
	if err := model.DB.Transaction(func(tx *gorm.DB) error {
		for _, row := range rows {
			if err := tx.Save(&row).Error; err != nil {
				return err
			}
		}
		return nil
	}); err != nil {
		return err
	}
	Invalidate()
	return nil
}

func validateValue(key, value string) error {
	switch key {
	case ErrorNormalizationEnabled, RoutingExcludeTried, RoutingHealthEnabled, ResponseProjectionStrict, RoutingPriorityEnabled, FileStorageEnabled, InputTransferEnabled, OutputTransferEnabled, QueueRunnerEnabled, AlertEnabled, DiscountEnabled:
		if _, err := strconv.ParseBool(value); err != nil {
			return errors.New(key + " must be true or false")
		}
	case RoutingFailureThreshold:
		n, err := strconv.Atoi(value)
		if err != nil || n < 1 || n > 100 {
			return errors.New(key + " must be between 1 and 100")
		}
	case RoutingCooldownSeconds:
		n, err := strconv.Atoi(value)
		if err != nil || n < 1 || n > 86400 {
			return errors.New(key + " must be between 1 and 86400")
		}
	case FileStorageMaxFileMB:
		n, err := strconv.Atoi(value)
		if err != nil || n < 1 || n > 4096 {
			return errors.New(key + " must be between 1 and 4096")
		}
	case QueueShards:
		n, err := strconv.Atoi(value)
		if err != nil || n < 1 || n > 32 {
			return errors.New(key + " must be between 1 and 32")
		}
	case QueueBatchSize:
		n, err := strconv.Atoi(value)
		if err != nil || n < 1 || n > 1000 {
			return errors.New(key + " must be between 1 and 1000")
		}
	case QueuePollIntervalSeconds:
		n, err := strconv.Atoi(value)
		if err != nil || n < 1 || n > 3600 {
			return errors.New(key + " must be between 1 and 3600")
		}
	case QueueLeaseSeconds:
		n, err := strconv.Atoi(value)
		if err != nil || n < 10 || n > 86400 {
			return errors.New(key + " must be between 10 and 86400")
		}
	case QueueDefaultPriority:
		n, err := strconv.Atoi(value)
		if err != nil || n < 0 || n > 100000 {
			return errors.New(key + " must be between 0 and 100000")
		}
	case QueueAgingIntervalSeconds:
		n, err := strconv.Atoi(value)
		if err != nil || n < 0 || n > 86400 {
			return errors.New(key + " must be between 0 and 86400")
		}
	case AlertEvalIntervalSeconds:
		n, err := strconv.Atoi(value)
		if err != nil || n < 5 || n > 86400 {
			return errors.New(key + " must be between 5 and 86400")
		}
	case AlertRepeatIntervalSec:
		n, err := strconv.Atoi(value)
		if err != nil || n < 0 || n > 604800 {
			return errors.New(key + " must be between 0 and 604800")
		}
	case MetricsToken:
		if len(value) > 256 {
			return errors.New(key + " is too long")
		}
		if strings.ContainsAny(value, "\r\n") {
			return errors.New(key + " must not contain line breaks")
		}
	}
	return nil
}
