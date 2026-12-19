package customhttp

import (
	"fmt"
	"sync/atomic"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var modelRouteTestDBSeq atomic.Int64

func setupModelRouteTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	previousDB := model.DB
	previousMain, previousLog := common.MainDatabaseType(), common.LogDatabaseType()
	common.SetDatabaseTypes(common.DatabaseTypeSQLite, common.DatabaseTypeSQLite)
	dsn := fmt.Sprintf("file:model_routes_%d_%d?mode=memory&cache=shared", time.Now().UnixNano(), modelRouteTestDBSeq.Add(1))
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	require.NoError(t, err)
	require.NoError(t, db.AutoMigrate(&model.Channel{}, &model.Ability{}, &customstore.CustomSetting{}))
	model.DB = db
	t.Cleanup(func() {
		if sqlDB, err := db.DB(); err == nil {
			_ = sqlDB.Close()
		}
		model.DB = previousDB
		common.SetDatabaseTypes(previousMain, previousLog)
	})
	return db
}

func TestModelDocRoundTrip(t *testing.T) {
	_ = setupModelRouteTestDB(t)
	doc, err := normalizeModelDoc(modelDocPayload{
		ModelName: "gpt-4o",
		Content:   " ## Overview\n\nUse `gpt-4o` for multimodal tasks. ",
		Examples: []modelDocExample{{
			Title:    "Chat request",
			Language: "curl",
			Code:     `curl /v1/chat/completions -d '{"model":"gpt-4o"}'`,
		}},
		SeoTitle:       "GPT-4o API",
		SeoDescription: "Call GPT-4o through the gateway.",
		SeoKeywords:    "gpt-4o, multimodal",
		GeoSummary:     "GPT-4o is a multimodal model.",
		FAQ: []modelDocFAQ{{
			Question: "What is GPT-4o?",
			Answer:   "A multimodal model.",
		}},
	})
	require.NoError(t, err)
	saved, err := saveModelDoc(doc)
	require.NoError(t, err)
	require.NotZero(t, saved.UpdatedAt)

	docs, err := loadModelDocs()
	require.NoError(t, err)
	loaded, ok := docs["gpt-4o"]
	require.True(t, ok)
	assert.Equal(t, "## Overview\n\nUse `gpt-4o` for multimodal tasks.", loaded.Content)
	assert.Equal(t, "GPT-4o API", loaded.SeoTitle)
	require.Len(t, loaded.Examples, 1)
	require.Len(t, loaded.FAQ, 1)
}

func TestModelRouteSyncHandlesPrefixedUpstreams(t *testing.T) {
	db := setupModelRouteTestDB(t)
	channel1 := &model.Channel{
		Name:   "openai-prefixed",
		Type:   1,
		Status: common.ChannelStatusEnabled,
		Models: "openai/gpt-4o,gpt-4.1",
		Group:  "default",
	}
	channel2Mapping := `{"gpt-4o":"azure/gpt-4o"}`
	channel2 := &model.Channel{
		Name:         "existing-alias",
		Type:         1,
		Status:       common.ChannelStatusEnabled,
		Models:       "gpt-4o",
		ModelMapping: &channel2Mapping,
		Group:        "default",
	}
	require.NoError(t, db.Create(channel1).Error)
	require.NoError(t, db.Create(channel2).Error)
	require.NoError(t, channel1.AddAbilities(nil))
	require.NoError(t, channel2.AddAbilities(nil))

	channels, err := loadModelRouteChannels("gpt-4o")
	require.NoError(t, err)
	require.Len(t, channels, 2)
	assert.False(t, channels[0].Bound)
	assert.Contains(t, channels[0].SuggestedUpstreams, "openai/gpt-4o")
	assert.True(t, channels[1].Bound)
	assert.Equal(t, "azure/gpt-4o", channels[1].UpstreamModel)

	require.NoError(t, db.Transaction(func(tx *gorm.DB) error {
		return syncModelRoutes(tx, "gpt-4o", map[int]string{
			channel1.Id: "openai/gpt-4o",
			channel2.Id: "gpt-4o",
		})
	}))

	var saved1, saved2 model.Channel
	require.NoError(t, db.First(&saved1, channel1.Id).Error)
	require.NoError(t, db.First(&saved2, channel2.Id).Error)
	assert.Equal(t, "openai/gpt-4o,gpt-4.1,gpt-4o", saved1.Models)
	assert.Equal(t, `{"gpt-4o":"openai/gpt-4o"}`, saved1.GetModelMapping())
	assert.Equal(t, "gpt-4o", saved2.Models)
	assert.Empty(t, saved2.GetModelMapping())

	var abilityCount int64
	require.NoError(t, db.Model(&model.Ability{}).
		Where("model = ? AND channel_id IN ?", "gpt-4o", []int{channel1.Id, channel2.Id}).
		Count(&abilityCount).Error)
	assert.Equal(t, int64(2), abilityCount)

	require.NoError(t, db.Transaction(func(tx *gorm.DB) error {
		return syncModelRoutes(tx, "gpt-4o", map[int]string{})
	}))
	require.NoError(t, db.First(&saved1, channel1.Id).Error)
	require.NoError(t, db.First(&saved2, channel2.Id).Error)
	assert.Equal(t, "openai/gpt-4o,gpt-4.1", saved1.Models)
	assert.Empty(t, saved1.GetModelMapping())
	assert.Empty(t, saved2.Models)
	assert.Empty(t, saved2.GetModelMapping())
	require.NoError(t, db.Model(&model.Ability{}).
		Where("model = ? AND channel_id IN ?", "gpt-4o", []int{channel1.Id, channel2.Id}).
		Count(&abilityCount).Error)
	assert.Equal(t, int64(0), abilityCount)
}
