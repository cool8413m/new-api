package customhttp

import (
	"github.com/QuantumNous/new-api/common"
	custommonitor "github.com/QuantumNous/new-api/custom/monitor"
	"github.com/gin-gonic/gin"
)

func GetMonitorOverview(c *gin.Context) {
	common.ApiSuccess(c, custommonitor.GetOverview())
}
