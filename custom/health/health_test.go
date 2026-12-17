package health

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestHealthzAndReadyz(t *testing.T) {
	gin.SetMode(gin.TestMode)
	dsn := fmt.Sprintf("file:custom_health_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	require.NoError(t, err)
	previous := model.DB
	model.DB = db
	previousRedis := common.RedisEnabled
	common.RedisEnabled = false
	resetForTest()
	t.Cleanup(func() {
		model.DB = previous
		common.RedisEnabled = previousRedis
		resetForTest()
	})

	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodGet, "/healthz", nil)
	Healthz(c)
	assert.Equal(t, http.StatusOK, recorder.Code)

	status, body := Ready(c)
	assert.Equal(t, http.StatusOK, status)
	assert.Equal(t, true, body["ready"])

	BeginShutdown()
	status, body = Ready(c)
	assert.Equal(t, http.StatusServiceUnavailable, status)
	assert.Equal(t, "draining", body["reason"])
}
