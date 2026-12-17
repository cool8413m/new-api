package filestore

import (
	"context"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/gin-gonic/gin"
)

var inputMediaFields = map[string]bool{
	"image":             true,
	"image_url":         true,
	"images":            true,
	"image_input":       true,
	"input_image":       true,
	"input_reference":   true,
	"reference_image":   true,
	"reference_images":  true,
	"first_frame":       true,
	"first_frame_image": true,
	"last_frame":        true,
	"last_frame_image":  true,
	"mask":              true,
	"audio":             true,
	"audio_url":         true,
	"video":             true,
	"video_url":         true,
	"media":             true,
	"media_url":         true,
	"init_image":        true,
	"init_images":       true,
}

func routeContextForRequest(c *gin.Context, channel *model.Channel) RouteContext {
	ctx := RouteContext{}
	if channel != nil {
		ctx.ChannelID = channel.Id
		ctx.ChannelType = channel.Type
		ctx.PluginKey = channel.GetSetting().TaskPluginKey
	}
	if c != nil {
		if ctx.ChannelID == 0 {
			if id := common.GetContextKeyInt(c, constant.ContextKeyChannelId); id > 0 {
				ctx.ChannelID = id
			} else {
				ctx.ChannelID = c.GetInt("channel_id")
			}
		}
		if ctx.ChannelType == 0 {
			if channelType := common.GetContextKeyInt(c, constant.ContextKeyChannelType); channelType > 0 {
				ctx.ChannelType = channelType
			} else {
				ctx.ChannelType = c.GetInt("channel_type")
			}
		}
		if ctx.ModelName == "" {
			ctx.ModelName = common.GetContextKeyString(c, constant.ContextKeyOriginalModel)
			if ctx.ModelName == "" {
				ctx.ModelName = c.GetString("original_model")
			}
			if ctx.ModelName == "" {
				ctx.ModelName = c.GetString("model")
			}
		}
		if ctx.Group == "" {
			ctx.Group = common.GetContextKeyString(c, constant.ContextKeyUsingGroup)
			if ctx.Group == "" {
				ctx.Group = c.GetString("group")
			}
		}
	}
	return ctx
}

func looksLikePlatformAsset(rawURL string) bool {
	parsed, err := url.Parse(rawURL)
	if err != nil || parsed == nil {
		return false
	}
	if strings.HasPrefix(parsed.Path, "/assets/") {
		return true
	}
	if base := PublicAssetBaseURL(); base != "" {
		if baseURL, err := url.Parse(base); err == nil && strings.EqualFold(baseURL.Host, parsed.Host) &&
			strings.HasPrefix(parsed.Path, "/assets/") {
			return true
		}
	}
	return false
}

func rewriteInputString(c *gin.Context, raw string, fieldName string, route RouteContext) (string, bool) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return raw, false
	}
	if !strings.HasPrefix(trimmed, "data:") && !strings.HasPrefix(trimmed, "http://") && !strings.HasPrefix(trimmed, "https://") {
		return raw, false
	}
	if strings.HasPrefix(trimmed, "http://") || strings.HasPrefix(trimmed, "https://") {
		if looksLikePlatformAsset(trimmed) {
			return raw, false
		}
	}
	limit := MaxFileBytes()
	var (
		data       []byte
		mimeType   string
		sourceType string
		sourceURL  string
		name       string
	)
	if strings.HasPrefix(trimmed, "data:") {
		decoded, mime, err := decodeDataURL(trimmed)
		if err != nil {
			return raw, false
		}
		data = decoded
		mimeType = mime
		sourceType = "data"
		name = fieldName
	} else {
		resp, err := service.DoDownloadRequest(trimmed, "input_asset_transfer")
		if err != nil {
			logger.LogWarn(c, common.LogText("file storage: input download failed: %v", err))
			return raw, false
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return raw, false
		}
		body, readErr := io.ReadAll(io.LimitReader(resp.Body, limit+1))
		if readErr != nil {
			return raw, false
		}
		data = body
		mimeType = resp.Header.Get("Content-Type")
		sourceType = "url"
		sourceURL = trimmed
		parsed, _ := url.Parse(trimmed)
		name = fieldName
		if parsed != nil && parsed.Path != "" {
			name = parsed.Path
		}
	}
	if len(data) == 0 || int64(len(data)) > limit {
		return raw, false
	}
	if mimeType == "" {
		mimeType = DetectMime(name, "", data)
	}
	mimeType = DetectMime(name, mimeType, data)
	userID := 0
	requestID := ""
	if c != nil {
		userID = c.GetInt("id")
		requestID = c.GetString(common.RequestIdKey)
	}
	asset, backend, err := storeAsset(context.Background(), route, "input", "", fieldName, name, mimeType,
		sourceType, sourceURL, userID, requestID, data)
	if err != nil {
		logger.LogWarn(c, common.LogText("file storage: input upload failed: %v", err))
		return raw, false
	}
	publicURL := AssetURL(asset, backend)
	if publicURL == "" {
		return raw, false
	}
	return publicURL, true
}

func rewriteMediaValue(c *gin.Context, value any, fieldName string, route RouteContext, depth int) (any, bool) {
	if depth > 12 {
		return value, false
	}
	switch typed := value.(type) {
	case string:
		return rewriteInputString(c, typed, fieldName, route)
	case []any:
		changed := false
		out := make([]any, len(typed))
		for i, item := range typed {
			next, itemChanged := rewriteMediaValue(c, item, fieldName, route, depth+1)
			out[i] = next
			if itemChanged {
				changed = true
			}
		}
		if changed {
			return out, true
		}
		return value, false
	case map[string]any:
		changed := false
		if rawURL, ok := typed["url"].(string); ok {
			if next, urlChanged := rewriteInputString(c, rawURL, fieldName, route); urlChanged {
				typed["url"] = next
				changed = true
			}
		}
		for key, child := range typed {
			if key == "url" {
				continue
			}
			if inputMediaFields[strings.ToLower(key)] {
				if next, childChanged := rewriteMediaValue(c, child, key, route, depth+1); childChanged {
					typed[key] = next
					changed = true
				}
			}
		}
		return typed, changed
	default:
		return value, false
	}
}

func rewriteNode(c *gin.Context, value any, route RouteContext, depth int) (any, bool) {
	if depth > 24 {
		return value, false
	}
	switch typed := value.(type) {
	case map[string]any:
		changed := false
		for key, child := range typed {
			if inputMediaFields[strings.ToLower(key)] {
				if next, childChanged := rewriteMediaValue(c, child, key, route, depth+1); childChanged {
					typed[key] = next
					changed = true
				}
				continue
			}
			if next, childChanged := rewriteNode(c, child, route, depth+1); childChanged {
				typed[key] = next
				changed = true
			}
		}
		return typed, changed
	case []any:
		changed := false
		for i, child := range typed {
			if next, childChanged := rewriteNode(c, child, route, depth+1); childChanged {
				typed[i] = next
				changed = true
			}
		}
		return typed, changed
	default:
		return value, false
	}
}

// RewriteRequestBody copies recognized input media URL/data values into
// platform object storage and replaces them with platform-served URLs. Any
// failure keeps the original request body unchanged.
func RewriteRequestBody(c *gin.Context, storage common.BodyStorage, channel *model.Channel) common.BodyStorage {
	if storage == nil || c == nil || c.Request == nil || !InputTransferEnabled() {
		return storage
	}
	contentType := strings.ToLower(c.GetHeader("Content-Type"))
	if !strings.Contains(contentType, "application/json") {
		return storage
	}
	if storage.Size() <= 0 || storage.Size() > MaxFileBytes()*2 {
		return storage
	}
	raw, err := storage.Bytes()
	if err != nil || len(raw) == 0 {
		return storage
	}
	var payload any
	if err := common.Unmarshal(raw, &payload); err != nil {
		return storage
	}
	route := routeContextForRequest(c, channel)
	if route.ChannelID == 0 && route.ChannelType == 0 && route.PluginKey == "" && route.ModelName == "" {
		return storage
	}
	rewritten, changed := rewriteNode(c, payload, route, 0)
	if !changed {
		return storage
	}
	encoded, err := common.Marshal(rewritten)
	if err != nil {
		return storage
	}
	replacement, err := common.CreateBodyStorage(encoded)
	if err != nil {
		return storage
	}
	c.Set(common.KeyBodyStorage, replacement)
	c.Request.Body = io.NopCloser(replacement)
	c.Request.ContentLength = int64(len(encoded))
	c.Request.Header.Set("Content-Length", strconv.Itoa(len(encoded)))
	_ = storage.Close()
	return replacement
}
