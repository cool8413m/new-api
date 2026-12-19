package custom

import (
	customalert "github.com/QuantumNous/new-api/custom/alert"
	customfilestore "github.com/QuantumNous/new-api/custom/filestore"
	customhealth "github.com/QuantumNous/new-api/custom/health"
	customhttp "github.com/QuantumNous/new-api/custom/httpapi"
	customqueue "github.com/QuantumNous/new-api/custom/queue"
	customrouting "github.com/QuantumNous/new-api/custom/routing"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

// Init wires custom extension hooks after upstream resources are initialized.
func Init() {
	initPersistentSessionSecret()
	model.ChannelHealthFilter = customrouting.IsHealthy
	customsettings.Invalidate()
	service.SetTaskArtifactStore(customfilestore.NewArtifactStore())
	service.TaskOutputPersistHook = customfilestore.ScheduleTerminalTask
	service.RequestBodyRewriteHook = customfilestore.RewriteRequestBody
}

// Start launches background components after upstream adaptor factories and
// resource hooks are wired. It is called once from main before serving.
func Start() {
	service.RegisterSystemTaskHandler(customalert.NewEvaluatorHandler())
	customqueue.Start()
}

// BeginShutdown marks this node not ready so load balancers stop routing new
// requests before the HTTP server starts graceful shutdown.
func BeginShutdown() {
	customhealth.BeginShutdown()
}

// InitRoutes registers the additive /api/custom management surface. It is
// called once from router.SetRouter before upstream routes are mounted.
func InitRoutes(router *gin.Engine) {
	if router == nil {
		return
	}
	router.GET("/healthz", middleware.DisableCache(), customhealth.Healthz)
	router.GET("/readyz", middleware.DisableCache(), customhealth.Readyz)
	group := router.Group("/api/custom")
	group.Use(middleware.DisableCache(), middleware.AdminAuth())
	{
		group.GET("/settings", customhttp.GetSettings)
		group.PUT("/settings", customhttp.UpdateSettings)

		group.GET("/model-routes", customhttp.GetModelRoute)
		group.PUT("/model-routes", customhttp.SaveModelRoute)
		group.GET("/model-docs", customhttp.GetModelDoc)
		group.PUT("/model-docs", customhttp.SaveModelDoc)

		group.GET("/error-catalog", customhttp.GetErrorCatalog)
		group.GET("/error-rules", customhttp.ListErrorRules)
		group.POST("/error-rules", customhttp.SaveErrorRule)
		group.DELETE("/error-rules/:id", customhttp.DeleteErrorRule)
		group.POST("/error-rules/preview", customhttp.PreviewErrorRule)

		group.GET("/task-failures", customhttp.ListTaskFailures)
		group.GET("/task-failures/stats", customhttp.GetFailureStats)
		group.GET("/routing/health", customhttp.GetRoutingHealth)
		group.GET("/monitor/overview", customhttp.GetMonitorOverview)

		group.GET("/queue/overview", customhttp.GetQueueOverview)
		group.GET("/queue/priority-rules", customhttp.ListQueuePriorityRules)
		group.POST("/queue/priority-rules", customhttp.SaveQueuePriorityRule)
		group.DELETE("/queue/priority-rules/:id", customhttp.DeleteQueuePriorityRule)
		group.GET("/queue/tasks", customhttp.ListQueueTasks)
		group.POST("/queue/tasks/:task_id/priority", customhttp.SetQueueTaskPriority)

		group.GET("/alert/catalog", customhttp.GetAlertCatalog)
		group.GET("/alert/rules", customhttp.ListAlertRules)
		group.POST("/alert/rules", customhttp.SaveAlertRule)
		group.DELETE("/alert/rules/:id", customhttp.DeleteAlertRule)
		group.POST("/alert/rules/:id/silence", customhttp.SilenceAlertRule)
		group.GET("/alert/events", customhttp.ListAlertEvents)
		group.POST("/alert/events/:id/ack", customhttp.AckAlertEvent)
		group.GET("/alert/overview", customhttp.GetAlertOverview)
		group.GET("/alert/channels", customhttp.ListAlertChannels)
		group.POST("/alert/channels", customhttp.SaveAlertChannel)
		group.DELETE("/alert/channels/:id", customhttp.DeleteAlertChannel)
		group.POST("/alert/channels/:id/test", customhttp.TestAlertChannel)

		group.GET("/discount/rules", customhttp.ListDiscountRules)
		group.POST("/discount/rules", customhttp.SaveDiscountRule)
		group.DELETE("/discount/rules/:id", customhttp.DeleteDiscountRule)
		group.GET("/discount/audit", customhttp.ListDiscountAudit)
		group.POST("/discount/quote", customhttp.QuoteDiscount)

		group.GET("/integration/overview", customhttp.GetIntegrationOverview)
		group.GET("/integration/plugin-template", customhttp.DownloadIntegrationPluginTemplate)
		group.GET("/integration/plugin-sdk", customhttp.DownloadIntegrationPluginSDK)

		group.GET("/storage/backends", customhttp.ListStorageBackends)
		group.POST("/storage/backends", customhttp.SaveStorageBackend)
		group.DELETE("/storage/backends/:id", customhttp.DeleteStorageBackend)
		group.POST("/storage/backends/:id/test", customhttp.TestStorageBackend)
		group.GET("/storage/routes", customhttp.ListStorageRoutes)
		group.POST("/storage/routes", customhttp.SaveStorageRoute)
		group.DELETE("/storage/routes/:id", customhttp.DeleteStorageRoute)
		group.GET("/storage/assets", customhttp.ListFileAssets)
		group.GET("/storage/assets/:id/url", customhttp.GetFileAssetURL)
		group.DELETE("/storage/assets/:id", customhttp.DeleteFileAsset)
		group.GET("/storage/jobs", customhttp.ListTransferJobs)
		group.POST("/storage/jobs/:id/retry", customhttp.RetryTransferJob)
		group.GET("/storage/stats", customhttp.GetStorageStats)
	}
	router.GET("/api/custom/public/model-docs", middleware.DisableCache(), customhttp.GetPublicModelDocs)
	router.GET("/api/custom/public/model-protocols", middleware.DisableCache(), customhttp.GetPublicModelProtocols)
	router.GET("/api/custom/public/error-catalog", middleware.DisableCache(), customhttp.GetErrorCatalog)
	router.GET("/assets/:id", customhttp.ServePublicAsset)
	router.GET("/custom/metrics", middleware.DisableCache(), customhttp.ServeMetrics)
}
