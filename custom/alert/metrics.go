package alert

import (
	"strings"
	"time"

	custommonitor "github.com/QuantumNous/new-api/custom/monitor"
)

type MetricDefinition struct {
	Key         string `json:"key"`
	Description string `json:"description"`
	Unit        string `json:"unit"`
}

var metricDefinitions = []MetricDefinition{
	{Key: "system.cpu_usage", Description: "CPU usage percentage", Unit: "percent"},
	{Key: "system.memory_usage", Description: "Memory usage percentage", Unit: "percent"},
	{Key: "system.disk_usage", Description: "Disk usage percentage", Unit: "percent"},
	{Key: "system.goroutines", Description: "Goroutine count", Unit: "count"},
	{Key: "node.online", Description: "Online gateway nodes", Unit: "count"},
	{Key: "node.total", Description: "Total registered gateway nodes", Unit: "count"},
	{Key: "node.offline", Description: "Offline gateway nodes", Unit: "count"},
	{Key: "queue.unfinished_tasks", Description: "Unfinished async tasks", Unit: "count"},
	{Key: "queue.oldest_task_age_seconds", Description: "Age of the oldest unfinished task", Unit: "seconds"},
	{Key: "queue.system_pending", Description: "Pending system tasks", Unit: "count"},
	{Key: "queue.system_running", Description: "Running system tasks", Unit: "count"},
	{Key: "queue.transfer_failed", Description: "Failed file transfer jobs", Unit: "count"},
	{Key: "queue.transfer_pending", Description: "Pending file transfer jobs", Unit: "count"},
	{Key: "storage.assets", Description: "Stored file assets", Unit: "count"},
	{Key: "storage.total_size", Description: "Stored file bytes", Unit: "bytes"},
	{Key: "tasks.failures_total", Description: "Recorded task failure records", Unit: "count"},
	{Key: "tasks.unknown_failures", Description: "Unknown normalized task failure records", Unit: "count"},
	{Key: "channel.unhealthy_count", Description: "Channels currently in health cooldown", Unit: "count"},
}

func MetricCatalog() []MetricDefinition {
	out := make([]MetricDefinition, len(metricDefinitions))
	copy(out, metricDefinitions)
	return out
}

func SupportedMetrics() map[string]bool {
	out := make(map[string]bool, len(metricDefinitions))
	for _, def := range metricDefinitions {
		out[def.Key] = true
	}
	return out
}

func MetricValues(overview custommonitor.Overview) map[string]float64 {
	now := time.Now().Unix()
	unhealthy := 0
	for _, health := range overview.Health {
		if health.CooldownUntilUnix > now {
			unhealthy++
		}
	}
	return map[string]float64{
		"system.cpu_usage":              overview.System.CPUUsage,
		"system.memory_usage":           overview.System.MemoryUsage,
		"system.disk_usage":             overview.System.DiskUsage,
		"system.goroutines":             float64(overview.System.Goroutines),
		"node.online":                   float64(overview.Nodes.Online),
		"node.total":                    float64(overview.Nodes.Total),
		"node.offline":                  float64(max(0, overview.Nodes.Total-overview.Nodes.Online)),
		"queue.unfinished_tasks":        float64(overview.Queue.UnfinishedTasks),
		"queue.oldest_task_age_seconds": float64(overview.Queue.OldestTaskAgeSec),
		"queue.system_pending":          float64(overview.Queue.SystemPending),
		"queue.system_running":          float64(overview.Queue.SystemRunning),
		"queue.transfer_failed":         float64(overview.Queue.TransferFailed),
		"queue.transfer_pending":        float64(overview.Queue.TransferPending),
		"storage.assets":                float64(overview.Storage.Assets),
		"storage.total_size":            float64(overview.Storage.TotalSize),
		"tasks.failures_total":          float64(overview.Failures.Total),
		"tasks.unknown_failures":        float64(overview.Failures.Unknown),
		"channel.unhealthy_count":       float64(unhealthy),
	}
}

func compares(value float64, operator string, threshold float64) bool {
	switch strings.ToLower(strings.TrimSpace(operator)) {
	case "gt":
		return value > threshold
	case "gte":
		return value >= threshold
	case "lt":
		return value < threshold
	case "lte":
		return value <= threshold
	case "eq":
		return value == threshold
	case "ne":
		return value != threshold
	default:
		return false
	}
}
