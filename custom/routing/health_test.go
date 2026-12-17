package routing

import (
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/dto"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func resetHealthForTest(t *testing.T) {
	t.Helper()
	healthMu.Lock()
	previous := health
	health = map[int]*HealthState{}
	healthMu.Unlock()
	t.Cleanup(func() {
		healthMu.Lock()
		health = previous
		healthMu.Unlock()
	})
}

func TestHealthCooldownAndRecovery(t *testing.T) {
	resetHealthForTest(t)
	channel := &model.Channel{Id: 77, Status: common.ChannelStatusEnabled}
	require.True(t, IsHealthy(channel))

	RecordFailure(77, 502)
	RecordFailure(77, 502)
	assert.True(t, IsHealthy(channel), "default threshold is not reached yet")
	RecordFailure(77, 502)
	assert.False(t, IsHealthy(channel))

	RecordSuccess(77)
	assert.True(t, IsHealthy(channel))
}

func TestApplySelectionFiltersAddsExcludedChannels(t *testing.T) {
	resetHealthForTest(t)
	gin.SetMode(gin.TestMode)
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Set("use_channel", []string{"3"})
	RecordAttempt(c, 5)

	ApplySelectionFilters(c)

	constraints, ok := common.GetContextKeyType[*dto.ChannelConstraints](c, constant.ContextKeyChannelConstraints)
	require.True(t, ok)
	require.NotNil(t, constraints)
	var excluded *dto.ChannelFilter
	for i := range constraints.Filters {
		if constraints.Filters[i].Kind == dto.FilterExcludedChannel {
			excluded = &constraints.Filters[i]
			break
		}
	}
	require.NotNil(t, excluded)
	assert.ElementsMatch(t, []int{3, 5}, excluded.ExcludedChannelIDs)

	// Calling again updates the existing filter instead of appending duplicates.
	ApplySelectionFilters(c)
	count := 0
	for _, filter := range constraints.Filters {
		if filter.Kind == dto.FilterExcludedChannel {
			count++
		}
	}
	assert.Equal(t, 1, count)
}
