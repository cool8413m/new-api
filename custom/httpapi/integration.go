package customhttp

import (
	"fmt"
	"net/http"

	"github.com/QuantumNous/new-api/common"
	customintegration "github.com/QuantumNous/new-api/custom/integration"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

func GetIntegrationOverview(c *gin.Context) {
	baseURL := customintegration.RequestBaseURL(c)
	common.ApiSuccess(c, customintegration.BuildOverview(baseURL, system_setting.ServerAddress, common.Version))
}

func DownloadIntegrationPluginTemplate(c *gin.Context) {
	data, err := customintegration.TemplateArchive()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	writeArchive(c, "newapi-plugin-template.zip", data)
}

func DownloadIntegrationPluginSDK(c *gin.Context) {
	data, err := customintegration.SDKArchive()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	writeArchive(c, "newapi-plugin-sdk.zip", data)
}

func writeArchive(c *gin.Context, filename string, data []byte) {
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, filename))
	c.Header("Cache-Control", "no-store")
	c.Data(http.StatusOK, "application/zip", data)
}
