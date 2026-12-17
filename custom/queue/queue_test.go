package queue

import (
	"fmt"
	"testing"
	"time"

	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupQueueTest(t *testing.T) *gorm.DB {
	t.Helper()
	dsn := fmt.Sprintf("file:custom_queue_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	require.NoError(t, err)
	require.NoError(t, customstore.Migrate(db))
	previous := model.DB
	model.DB = db
	InvalidateRuleCache()
	t.Cleanup(func() {
		model.DB = previous
		InvalidateRuleCache()
	})
	return db
}

func TestEffectivePriorityRulesAndManualOverride(t *testing.T) {
	db := setupQueueTest(t)
	task := &model.Task{
		TaskID:   "task_queue_1",
		Platform: "demo",
		Group:    "vip",
		Properties: model.Properties{
			OriginModelName: "demo-model",
		},
		SubmitTime: time.Now().Unix(),
	}
	require.NoError(t, db.Create(&customstore.CustomQueuePriorityRule{
		Name:       "vip model",
		MatchType:  "model",
		MatchValue: "demo-model",
		Priority:   500,
		Enabled:    true,
	}).Error)
	InvalidateRuleCache()
	priority := EffectivePriorityForTask(task, nil)
	assert.GreaterOrEqual(t, priority, 500)

	manual := 900
	state := &customstore.CustomTaskQueueState{ManualPriority: &manual}
	assert.Equal(t, 900, EffectivePriorityForTask(task, state))
}

func TestSetManualPriorityAndClear(t *testing.T) {
	setupQueueTest(t)
	priority := 800
	require.NoError(t, SetManualPriority("task_manual", "demo", &priority))
	state, err := TaskQueueStateFor("task_manual")
	require.NoError(t, err)
	require.NotNil(t, state)
	require.NotNil(t, state.ManualPriority)
	assert.Equal(t, 800, *state.ManualPriority)

	require.NoError(t, SetManualPriority("task_manual", "demo", nil))
	state, err = TaskQueueStateFor("task_manual")
	require.NoError(t, err)
	require.NotNil(t, state)
	assert.Nil(t, state.ManualPriority)
}

func TestAcquireLeaseHonorsExpiryAndOwner(t *testing.T) {
	setupQueueTest(t)
	acquired, err := acquireLease(1, "node-a", 30)
	require.NoError(t, err)
	assert.True(t, acquired)

	acquired, err = acquireLease(1, "node-b", 30)
	require.NoError(t, err)
	assert.False(t, acquired, "another owner cannot steal a live lease")

	acquired, err = acquireLease(1, "node-a", 30)
	require.NoError(t, err)
	assert.True(t, acquired, "the owner can renew its lease")

	// Force the lease expired; another node may take over.
	require.NoError(t, model.DB.Model(&customstore.CustomQueueLease{}).Where("shard_id = ?", 1).
		Update("locked_until", time.Now().Unix()-1).Error)
	acquired, err = acquireLease(1, "node-b", 30)
	require.NoError(t, err)
	assert.True(t, acquired)
}

func TestTaskShardIsStable(t *testing.T) {
	for _, id := range []int64{1, 2, 3, 100, 9999} {
		assert.Equal(t, taskShard(id, 4), int(id%4))
	}
	assert.Equal(t, 0, taskShard(123, 1))
}
