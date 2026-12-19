package customhttp

import (
	"fmt"
	"sync/atomic"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/pkg/jsplugin"
	_ "github.com/QuantumNous/new-api/plugins"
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

func TestPublicModelProtocolsIncludesSeedanceNativeAndHostProtocols(t *testing.T) {
	generation := jsplugin.DefaultRegistry.Generation()
	response := buildPublicModelProtocols(generation, "doubao-seedance-2-5-260628")
	assert.True(t, response.TaskModel)
	assert.Equal(t, "doubao", response.PluginKey)
	byProtocol := map[string]publicModelProtocol{}
	for _, protocol := range response.Protocols {
		byProtocol[protocol.Protocol] = protocol
	}
	require.Contains(t, byProtocol, "native")
	assert.Equal(t, "/api/v3/contents/generations/tasks", byProtocol["native"].Path)
	assert.Equal(t, "/api/v3/contents/generations/tasks/:task_id", byProtocol["native"].QueryPath)
	assert.Equal(t, "video", byProtocol["native"].Media)
	assert.True(t, byProtocol["native"].Native)
	require.Contains(t, byProtocol, "openai_video")
	assert.Equal(t, "/v1/videos", byProtocol["openai_video"].Path)
	require.Contains(t, byProtocol, "openai_responses")
	assert.Equal(t, "/v1/responses", byProtocol["openai_responses"].Path)
	assert.NotContains(t, byProtocol, "openai_image")

	chat := buildPublicModelProtocols(generation, "gpt-6.3-astra")
	assert.False(t, chat.TaskModel)
	assert.Empty(t, chat.Protocols)
}

func TestModelDocRoundTrip(t *testing.T) {
	_ = setupModelRouteTestDB(t)
	doc, err := normalizeModelDoc(modelDocPayload{
		ModelName: "gpt-4o",
		Locales: map[string]modelDocTranslation{
			"zh-CN": {
				Content:        " ## 概述\n\n使用 `gpt-4o` 处理多模态任务。 ",
				SeoTitle:       "GPT-4o API",
				SeoDescription: "通过网关调用 GPT-4o。",
				SeoKeywords:    "gpt-4o, 多模态",
				GeoSummary:     "GPT-4o 是一个多模态模型。",
				FAQ: []modelDocFAQ{{
					Question: "什么是 GPT-4o？",
					Answer:   "一个多模态模型。",
				}},
			},
			"en": {
				Content: "## Overview\n\nUse `gpt-4o` for multimodal tasks.",
			},
		},
	})
	require.NoError(t, err)
	saved, err := saveModelDoc(doc)
	require.NoError(t, err)
	require.NotZero(t, saved.UpdatedAt)

	docs, err := loadModelDocs()
	require.NoError(t, err)
	loaded, ok := docs["gpt-4o"]
	require.True(t, ok)
	require.Contains(t, loaded.Locales, "zh-CN")
	require.Contains(t, loaded.Locales, "en")
	assert.Equal(t, "## 概述\n\n使用 `gpt-4o` 处理多模态任务。", loaded.Locales["zh-CN"].Content)
	assert.Equal(t, "GPT-4o API", loaded.Locales["zh-CN"].SeoTitle)
	require.Len(t, loaded.Locales["zh-CN"].FAQ, 1)

	resolved := resolveModelDocLocale(loaded, "en")
	assert.Equal(t, "## Overview\n\nUse `gpt-4o` for multimodal tasks.", resolved.Content)
	assert.Equal(t, "GPT-4o API", resolved.SeoTitle)

	resolvedFallback := resolveModelDocLocale(loaded, "fr")
	assert.Equal(t, "## 概述\n\n使用 `gpt-4o` 处理多模态任务。", resolvedFallback.Content)
	assert.Equal(t, "GPT-4o API", resolvedFallback.SeoTitle)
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
