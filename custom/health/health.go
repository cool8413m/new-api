package health

import (
	"context"
	"net/http"
	"os"
	"strings"
	"sync/atomic"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

var draining atomic.Bool

func BeginShutdown() {
	draining.Store(true)
}

func IsDraining() bool {
	return draining.Load()
}

func resetForTest() {
	draining.Store(false)
}

func Region() string {
	return strings.TrimSpace(os.Getenv("NODE_REGION"))
}

func Zone() string {
	return strings.TrimSpace(os.Getenv("NODE_ZONE"))
}

func Healthz(c *gin.Context) {
	if IsDraining() {
		c.JSON(http.StatusOK, gin.H{
			"status":     "draining",
			"node":       common.NodeName,
			"region":     Region(),
			"zone":       Zone(),
			"version":    common.Version,
			"checked_at": time.Now().Unix(),
		})
		return
	}
	c.JSON(http.StatusOK, gin.H{
		"status":     "ok",
		"node":       common.NodeName,
		"region":     Region(),
		"zone":       Zone(),
		"version":    common.Version,
		"checked_at": time.Now().Unix(),
	})
}

func Ready(c *gin.Context) (int, gin.H) {
	if IsDraining() {
		return http.StatusServiceUnavailable, gin.H{"ready": false, "reason": "draining"}
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
	defer cancel()
	checks := gin.H{}
	if model.DB == nil {
		checks["database"] = "missing"
		return http.StatusServiceUnavailable, gin.H{"ready": false, "reason": "database_unavailable", "checks": checks}
	}
	sqlDB, err := model.DB.DB()
	if err != nil || sqlDB == nil {
		checks["database"] = "unavailable"
		return http.StatusServiceUnavailable, gin.H{"ready": false, "reason": "database_unavailable", "checks": checks}
	}
	if err := sqlDB.PingContext(ctx); err != nil {
		checks["database"] = "error"
		return http.StatusServiceUnavailable, gin.H{"ready": false, "reason": "database_unavailable", "checks": checks}
	}
	checks["database"] = "ok"

	if common.RedisEnabled && common.RDB != nil {
		if err := common.RDB.Ping(ctx).Err(); err != nil {
			checks["redis"] = "error"
			return http.StatusServiceUnavailable, gin.H{"ready": false, "reason": "redis_unavailable", "checks": checks}
		}
		checks["redis"] = "ok"
	} else {
		checks["redis"] = "disabled"
	}

	overload := common.CheckSystemOverload(common.GetSystemStatus(), common.GetPerformanceMonitorConfig(), time.Now())
	if overload != nil {
		checks["system"] = "overloaded"
		return http.StatusServiceUnavailable, gin.H{
			"ready":  false,
			"reason": overload.Code,
			"checks": checks,
		}
	}
	checks["system"] = "ok"
	return http.StatusOK, gin.H{
		"ready":      true,
		"node":       common.NodeName,
		"region":     Region(),
		"zone":       Zone(),
		"version":    common.Version,
		"checked_at": time.Now().Unix(),
		"checks":     checks,
	}
}

func Readyz(c *gin.Context) {
	status, body := Ready(c)
	c.JSON(status, body)
}
