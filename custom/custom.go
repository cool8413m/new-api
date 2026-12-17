package custom

import (
	customhttp "github.com/QuantumNous/new-api/custom/httpapi"
	customrouting "github.com/QuantumNous/new-api/custom/routing"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

// Init wires custom extension hooks after upstream resources are initialized.
func Init() {
	model.ChannelHealthFilter = customrouting.IsHealthy
	customsettings.Invalidate()
}

// InitRoutes registers the additive /api/custom management surface. It is
// called once from router.SetRouter before upstream routes are mounted.
func InitRoutes(router *gin.Engine) {
	if router == nil {
		return
	}
	group := router.Group("/api/custom")
	group.Use(middleware.DisableCache(), middleware.AdminAuth())
	{
		group.GET("/settings", customhttp.GetSettings)
		group.PUT("/settings", customhttp.UpdateSettings)

		group.GET("/error-catalog", customhttp.GetErrorCatalog)
		group.GET("/error-rules", customhttp.ListErrorRules)
		group.POST("/error-rules", customhttp.SaveErrorRule)
		group.DELETE("/error-rules/:id", customhttp.DeleteErrorRule)
		group.POST("/error-rules/preview", customhttp.PreviewErrorRule)

		group.GET("/task-failures", customhttp.ListTaskFailures)
		group.GET("/task-failures/stats", customhttp.GetFailureStats)
		group.GET("/routing/health", customhttp.GetRoutingHealth)
	}
}
