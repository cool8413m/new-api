package customhttp

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/QuantumNous/new-api/common"
	customalert "github.com/QuantumNous/new-api/custom/alert"
	custommonitor "github.com/QuantumNous/new-api/custom/monitor"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

func ServeMetrics(c *gin.Context) {
	requiredToken := strings.TrimSpace(customsettings.Get(customsettings.MetricsToken))
	if requiredToken != "" {
		token := strings.TrimSpace(c.GetHeader("X-Metrics-Token"))
		if token == "" {
			authorization := strings.TrimSpace(c.GetHeader("Authorization"))
			if strings.HasPrefix(strings.ToLower(authorization), "bearer ") {
				token = strings.TrimSpace(authorization[7:])
			}
		}
		if token == "" || token != requiredToken {
			c.AbortWithStatus(http.StatusUnauthorized)
			return
		}
	}
	overview := custommonitor.GetOverview()
	values := customalert.MetricValues(overview)
	var b strings.Builder
	writeMetric := func(name, help, metricType string, value float64) {
		fmt.Fprintf(&b, "# HELP %s %s\n", name, help)
		fmt.Fprintf(&b, "# TYPE %s %s\n", name, metricType)
		fmt.Fprintf(&b, "%s %v\n", name, value)
	}
	writeMetric("new_api_custom_system_cpu_usage_percent", "CPU usage percentage", "gauge", values["system.cpu_usage"])
	writeMetric("new_api_custom_system_memory_usage_percent", "Memory usage percentage", "gauge", values["system.memory_usage"])
	writeMetric("new_api_custom_system_disk_usage_percent", "Disk usage percentage", "gauge", values["system.disk_usage"])
	writeMetric("new_api_custom_system_goroutines", "Goroutine count", "gauge", values["system.goroutines"])
	writeMetric("new_api_custom_nodes_online", "Online gateway nodes", "gauge", values["node.online"])
	writeMetric("new_api_custom_nodes_total", "Total gateway nodes", "gauge", values["node.total"])
	writeMetric("new_api_custom_queue_unfinished_tasks", "Unfinished async tasks", "gauge", values["queue.unfinished_tasks"])
	writeMetric("new_api_custom_queue_oldest_task_age_seconds", "Age of oldest unfinished task in seconds", "gauge", values["queue.oldest_task_age_seconds"])
	writeMetric("new_api_custom_system_tasks_pending", "Pending system tasks", "gauge", values["queue.system_pending"])
	writeMetric("new_api_custom_system_tasks_running", "Running system tasks", "gauge", values["queue.system_running"])
	writeMetric("new_api_custom_transfer_jobs_failed", "Failed file transfer jobs", "gauge", values["queue.transfer_failed"])
	writeMetric("new_api_custom_transfer_jobs_pending", "Pending file transfer jobs", "gauge", values["queue.transfer_pending"])
	writeMetric("new_api_custom_storage_assets", "Stored file assets", "gauge", values["storage.assets"])
	writeMetric("new_api_custom_storage_bytes", "Stored file bytes", "gauge", values["storage.total_size"])
	writeMetric("new_api_custom_task_failures_total", "Task failure records", "gauge", values["tasks.failures_total"])
	writeMetric("new_api_custom_task_failures_unknown", "Unknown task failure records", "gauge", values["tasks.unknown_failures"])
	writeMetric("new_api_custom_channel_unhealthy", "Channels in health cooldown", "gauge", values["channel.unhealthy_count"])

	activeAlerts := map[string]int64{"critical": 0, "warning": 0, "info": 0}
	if model.DB != nil {
		for severity := range activeAlerts {
			var count int64
			if err := model.DB.Model(&customstore.CustomAlertEvent{}).
				Where("status = ? AND severity = ?", "firing", severity).
				Count(&count).Error; err == nil {
				activeAlerts[severity] = count
			}
		}
	}
	fmt.Fprintf(&b, "# HELP new_api_custom_alert_active Active firing alerts by severity\n")
	fmt.Fprintf(&b, "# TYPE new_api_custom_alert_active gauge\n")
	for _, severity := range []string{"critical", "warning", "info"} {
		fmt.Fprintf(&b, "new_api_custom_alert_active{severity=%q} %d\n", severity, activeAlerts[severity])
	}
	common.SysLog(common.LogText("metrics scrape by %s", c.ClientIP()))
	c.Data(http.StatusOK, "text/plain; version=0.0.4; charset=utf-8", []byte(b.String()))
}
