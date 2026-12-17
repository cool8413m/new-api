package customhttp

import (
	"errors"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	customfilestore "github.com/QuantumNous/new-api/custom/filestore"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type backendInput struct {
	ID                int    `json:"id"`
	Name              string `json:"name"`
	Provider          string `json:"provider"`
	RegionLabel       string `json:"region_label"`
	Endpoint          string `json:"endpoint"`
	Bucket            string `json:"bucket"`
	Region            string `json:"region"`
	Prefix            string `json:"prefix"`
	AccessKey         string `json:"access_key"`
	SecretKey         string `json:"secret_key"`
	PublicBaseURL     string `json:"public_base_url"`
	PathStyle         bool   `json:"path_style"`
	PresignTTLSeconds int    `json:"presign_ttl_seconds"`
	Enabled           bool   `json:"enabled"`
}

func ListStorageBackends(c *gin.Context) {
	var backends []customstore.CustomStorageBackend
	if err := model.DB.Order("id ASC").Find(&backends).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	items := make([]gin.H, 0, len(backends))
	for _, backend := range backends {
		items = append(items, customfilestore.SanitizedBackend(backend))
	}
	common.ApiSuccess(c, gin.H{"items": items})
}

func SaveStorageBackend(c *gin.Context) {
	var input backendInput
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid storage backend payload")
		return
	}
	backend, err := buildStorageBackend(input)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	now := common.GetTimestamp()
	if backend.ID > 0 {
		var existing customstore.CustomStorageBackend
		if err := model.DB.First(&existing, backend.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				common.ApiErrorStatus(c, http.StatusNotFound, errors.New("storage backend not found"), nil)
				return
			}
			common.ApiError(c, err)
			return
		}
		if strings.TrimSpace(input.AccessKey) == "" {
			backend.AccessKey = existing.AccessKey
		}
		if strings.TrimSpace(input.SecretKey) == "" {
			backend.SecretKey = existing.SecretKey
		}
		backend.CreatedAt = existing.CreatedAt
		backend.UpdatedAt = now
		if err := model.DB.Save(&backend).Error; err != nil {
			common.ApiError(c, err)
			return
		}
		common.ApiSuccess(c, customfilestore.SanitizedBackend(backend))
		return
	}
	backend.CreatedAt = now
	backend.UpdatedAt = now
	if err := model.DB.Create(&backend).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, customfilestore.SanitizedBackend(backend))
}

func buildStorageBackend(input backendInput) (customstore.CustomStorageBackend, error) {
	name := strings.TrimSpace(input.Name)
	if name == "" {
		return customstore.CustomStorageBackend{}, errors.New("backend name is required")
	}
	if len([]rune(name)) > 128 {
		return customstore.CustomStorageBackend{}, errors.New("backend name is too long")
	}
	endpoint := strings.TrimSpace(input.Endpoint)
	if endpoint == "" {
		return customstore.CustomStorageBackend{}, errors.New("endpoint is required")
	}
	if !strings.Contains(endpoint, "://") {
		endpoint = "https://" + endpoint
	}
	parsed, err := url.Parse(endpoint)
	if err != nil || parsed == nil || parsed.Host == "" || parsed.User != nil {
		return customstore.CustomStorageBackend{}, errors.New("endpoint is invalid")
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return customstore.CustomStorageBackend{}, errors.New("endpoint must use http or https")
	}
	bucket := strings.TrimSpace(input.Bucket)
	if bucket == "" || strings.ContainsAny(bucket, "/\\ ") {
		return customstore.CustomStorageBackend{}, errors.New("bucket is required and must not contain path separators")
	}
	region := strings.TrimSpace(input.Region)
	if region == "" {
		region = "us-east-1"
	}
	prefix := strings.Trim(strings.TrimSpace(input.Prefix), "/")
	if strings.Contains(prefix, "..") || strings.ContainsAny(prefix, "\\") {
		return customstore.CustomStorageBackend{}, errors.New("prefix is invalid")
	}
	provider := strings.ToLower(strings.TrimSpace(input.Provider))
	if provider == "" {
		provider = "s3"
	}
	switch provider {
	case "s3", "minio", "oss", "cos", "r2":
	default:
		return customstore.CustomStorageBackend{}, errors.New("unsupported storage provider")
	}
	regionLabel := strings.ToLower(strings.TrimSpace(input.RegionLabel))
	if regionLabel == "" {
		regionLabel = "default"
	}
	presignTTL := input.PresignTTLSeconds
	if presignTTL <= 0 {
		presignTTL = 900
	}
	if presignTTL < 60 || presignTTL > 604800 {
		return customstore.CustomStorageBackend{}, errors.New("presign TTL must be between 60 and 604800 seconds")
	}
	publicBase := strings.TrimSpace(input.PublicBaseURL)
	if publicBase != "" {
		publicURL, err := url.Parse(publicBase)
		if err != nil || publicURL == nil || publicURL.Host == "" || publicURL.User != nil {
			return customstore.CustomStorageBackend{}, errors.New("public base URL is invalid")
		}
		if publicURL.Scheme != "http" && publicURL.Scheme != "https" {
			return customstore.CustomStorageBackend{}, errors.New("public base URL must use http or https")
		}
	}
	accessKey := strings.TrimSpace(input.AccessKey)
	secretKey := strings.TrimSpace(input.SecretKey)
	encryptedAccess := ""
	encryptedSecret := ""
	if accessKey != "" {
		encryptedAccess, err = customfilestore.EncryptSecret(accessKey)
		if err != nil {
			return customstore.CustomStorageBackend{}, err
		}
	}
	if secretKey != "" {
		encryptedSecret, err = customfilestore.EncryptSecret(secretKey)
		if err != nil {
			return customstore.CustomStorageBackend{}, err
		}
	}
	return customstore.CustomStorageBackend{
		ID:                input.ID,
		Name:              name,
		Provider:          provider,
		RegionLabel:       regionLabel,
		Endpoint:          endpoint,
		Bucket:            bucket,
		Region:            region,
		Prefix:            prefix,
		AccessKey:         encryptedAccess,
		SecretKey:         encryptedSecret,
		PublicBaseURL:     publicBase,
		PathStyle:         input.PathStyle,
		PresignTTLSeconds: presignTTL,
		Enabled:           input.Enabled,
	}, nil
}

func DeleteStorageBackend(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid backend id")
		return
	}
	if err := model.DB.Delete(&customstore.CustomStorageBackend{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func TestStorageBackend(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid backend id")
		return
	}
	backend, err := customfilestore.BackendByID(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	client, err := customfilestore.BackendClient(backend)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if err := client.Test(c.Request.Context()); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"ok": true})
}

type routeInput struct {
	ID         int    `json:"id"`
	Name       string `json:"name"`
	MatchType  string `json:"match_type"`
	MatchValue string `json:"match_value"`
	BackendID  int    `json:"backend_id"`
	Priority   int    `json:"priority"`
	Enabled    bool   `json:"enabled"`
}

func ListStorageRoutes(c *gin.Context) {
	routes := make([]customstore.CustomStorageRoute, 0)
	if err := model.DB.Order("priority ASC, id ASC").Find(&routes).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": routes})
}

func SaveStorageRoute(c *gin.Context) {
	var input routeInput
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid storage route payload")
		return
	}
	matchType := strings.ToLower(strings.TrimSpace(input.MatchType))
	if matchType == "" {
		matchType = "default"
	}
	switch matchType {
	case "default", "channel_id", "channel_type", "plugin", "model", "group":
	default:
		common.ApiErrorMsg(c, "unsupported route match type")
		return
	}
	matchValue := strings.TrimSpace(input.MatchValue)
	if matchType == "default" {
		matchValue = ""
	} else {
		if matchValue == "" {
			common.ApiErrorMsg(c, "route match value is required")
			return
		}
		if matchType == "channel_id" || matchType == "channel_type" {
			id, err := strconv.Atoi(matchValue)
			if err != nil || id < 0 {
				common.ApiErrorMsg(c, "route match value must be a non-negative integer")
				return
			}
		}
	}
	if len([]rune(matchValue)) > 191 {
		common.ApiErrorMsg(c, "route match value is too long")
		return
	}
	backend, err := customfilestore.BackendByID(input.BackendID)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	priority := input.Priority
	if priority <= 0 {
		priority = 100
	}
	if priority > 10000 {
		priority = 10000
	}
	now := common.GetTimestamp()
	route := customstore.CustomStorageRoute{
		ID:         input.ID,
		Name:       strings.TrimSpace(input.Name),
		MatchType:  matchType,
		MatchValue: matchValue,
		BackendID:  backend.ID,
		Priority:   priority,
		Enabled:    input.Enabled,
		UpdatedAt:  now,
	}
	if route.ID > 0 {
		var existing customstore.CustomStorageRoute
		if err := model.DB.First(&existing, route.ID).Error; err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				common.ApiErrorStatus(c, http.StatusNotFound, errors.New("storage route not found"), nil)
				return
			}
			common.ApiError(c, err)
			return
		}
		route.CreatedAt = existing.CreatedAt
		if err := model.DB.Save(&route).Error; err != nil {
			common.ApiError(c, err)
			return
		}
		common.ApiSuccess(c, route)
		return
	}
	route.CreatedAt = now
	if err := model.DB.Create(&route).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, route)
}

func DeleteStorageRoute(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid route id")
		return
	}
	if err := model.DB.Delete(&customstore.CustomStorageRoute{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func ListFileAssets(c *gin.Context) {
	limit := 50
	offset := 0
	if raw := c.Query("limit"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil {
			limit = min(max(parsed, 1), 200)
		}
	}
	if raw := c.Query("offset"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed >= 0 {
			offset = parsed
		}
	}
	query := model.DB.Model(&customstore.CustomFileAsset{})
	if direction := strings.TrimSpace(c.Query("direction")); direction != "" {
		query = query.Where("direction = ?", direction)
	}
	if status := strings.TrimSpace(c.Query("status")); status != "" {
		query = query.Where("status = ?", status)
	}
	if taskID := strings.TrimSpace(c.Query("task_id")); taskID != "" {
		query = query.Where("task_id = ?", taskID)
	}
	if channelID := strings.TrimSpace(c.Query("channel_id")); channelID != "" {
		if id, err := strconv.Atoi(channelID); err == nil && id > 0 {
			query = query.Where("channel_id = ?", id)
		}
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	var assets []customstore.CustomFileAsset
	if err := query.Order("id DESC").Limit(limit).Offset(offset).Find(&assets).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	backendCache := map[int]*customstore.CustomStorageBackend{}
	items := make([]gin.H, 0, len(assets))
	for _, asset := range assets {
		backend := backendCache[asset.BackendID]
		if backend == nil {
			if loaded, err := customfilestore.BackendByID(asset.BackendID); err == nil {
				backend = loaded
				backendCache[asset.BackendID] = loaded
			}
		}
		assetURL := ""
		if backend != nil && asset.Status == "stored" {
			assetURL = customfilestore.AssetURL(&asset, backend)
		}
		items = append(items, gin.H{
			"id":           asset.ID,
			"user_id":      asset.UserID,
			"request_id":   asset.RequestID,
			"task_id":      asset.TaskID,
			"direction":    asset.Direction,
			"channel_id":   asset.ChannelID,
			"channel_type": asset.ChannelType,
			"plugin_key":   asset.PluginKey,
			"model_name":   asset.ModelName,
			"artifact_key": asset.ArtifactKey,
			"backend_id":   asset.BackendID,
			"bucket":       asset.Bucket,
			"object_key":   asset.ObjectKey,
			"mime_type":    asset.MimeType,
			"size":         asset.Size,
			"sha256":       asset.SHA256,
			"source_type":  asset.SourceType,
			"status":       asset.Status,
			"error":        asset.Error,
			"created_at":   asset.CreatedAt,
			"url":          assetURL,
		})
	}
	common.ApiSuccess(c, gin.H{"items": items, "total": total, "limit": limit, "offset": offset})
}

func GetFileAssetURL(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid asset id")
		return
	}
	var asset customstore.CustomFileAsset
	if err := model.DB.First(&asset, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	backend, err := customfilestore.BackendByID(asset.BackendID)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"url": customfilestore.AssetURL(&asset, backend)})
}

func DeleteFileAsset(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid asset id")
		return
	}
	var asset customstore.CustomFileAsset
	if err := model.DB.First(&asset, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	if backend, err := customfilestore.BackendByID(asset.BackendID); err == nil {
		if client, err := customfilestore.BackendClient(backend); err == nil {
			_ = client.DeleteObject(c.Request.Context(), asset.ObjectKey)
		}
	}
	if err := model.DB.Delete(&customstore.CustomFileAsset{}, id).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"deleted": id})
}

func ListTransferJobs(c *gin.Context) {
	limit := 50
	offset := 0
	if raw := c.Query("offset"); raw != "" {
		if parsed, err := strconv.Atoi(raw); err == nil && parsed >= 0 {
			offset = parsed
		}
	}
	query := model.DB.Model(&customstore.CustomFileTransferJob{})
	var total int64
	if err := query.Count(&total).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	jobs := make([]customstore.CustomFileTransferJob, 0)
	if err := query.Order("id DESC").Limit(limit).Offset(offset).Find(&jobs).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": jobs, "total": total})
}

func RetryTransferJob(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorMsg(c, "invalid job id")
		return
	}
	if err := customfilestore.RunTransferJob(id); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"ok": true})
}

func GetStorageStats(c *gin.Context) {
	type countRow struct {
		Key   string `json:"key"`
		Count int64  `json:"count"`
	}
	var assets int64
	_ = model.DB.Model(&customstore.CustomFileAsset{}).Count(&assets).Error
	var totalSize struct {
		Total int64
	}
	_ = model.DB.Model(&customstore.CustomFileAsset{}).Select("COALESCE(SUM(size), 0) AS total").Scan(&totalSize).Error
	var backends int64
	_ = model.DB.Model(&customstore.CustomStorageBackend{}).Where("enabled = ?", true).Count(&backends).Error
	var routes int64
	_ = model.DB.Model(&customstore.CustomStorageRoute{}).Where("enabled = ?", true).Count(&routes).Error
	var failedJobs int64
	_ = model.DB.Model(&customstore.CustomFileTransferJob{}).Where("status = ?", "failed").Count(&failedJobs).Error
	byDirection := make([]countRow, 0)
	_ = model.DB.Model(&customstore.CustomFileAsset{}).
		Select("direction AS key, COUNT(*) AS count").Group("direction").Scan(&byDirection).Error
	common.ApiSuccess(c, gin.H{
		"assets":       assets,
		"total_size":   totalSize.Total,
		"backends":     backends,
		"routes":       routes,
		"failed_jobs":  failedJobs,
		"by_direction": byDirection,
	})
}

func ServePublicAsset(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": gin.H{"message": "Asset not found", "type": "invalid_request_error"}})
		return
	}
	expires, _ := strconv.ParseInt(c.Query("expires"), 10, 64)
	if !customfilestore.VerifyAssetToken(id, expires, c.Query("token")) {
		c.JSON(http.StatusForbidden, gin.H{"error": gin.H{"message": "Asset link is invalid or expired", "type": "permission_error"}})
		return
	}
	var asset customstore.CustomFileAsset
	if err := model.DB.First(&asset, id).Error; err != nil || asset.Status != "stored" {
		c.JSON(http.StatusNotFound, gin.H{"error": gin.H{"message": "Asset not found", "type": "invalid_request_error"}})
		return
	}
	backend, err := customfilestore.BackendByID(asset.BackendID)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": gin.H{"message": "Storage backend is unavailable", "type": "server_error"}})
		return
	}
	if err := customfilestore.ServeAsset(c, &asset, backend); err != nil {
		if !c.Writer.Written() {
			c.JSON(http.StatusBadGateway, gin.H{"error": gin.H{"message": "Failed to serve asset", "type": "server_error"}})
		}
	}
}
