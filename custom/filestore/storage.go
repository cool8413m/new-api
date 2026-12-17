package filestore

import (
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

const (
	secretPrefix   = "enc:v1:"
	publicAssetTTL = 7 * 24 * time.Hour
)

func secretKey() []byte {
	secret := common.CryptoSecret
	if secret == "" {
		secret = common.SessionSecret
	}
	sum := sha256.Sum256([]byte("custom-filestore:" + secret))
	return sum[:]
}

func EncryptSecret(value string) (string, error) {
	if value == "" {
		return "", nil
	}
	block, err := aes.NewCipher(secretKey())
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", err
	}
	ciphertext := gcm.Seal(nil, nonce, []byte(value), nil)
	payload := append(nonce, ciphertext...)
	return secretPrefix + base64.RawStdEncoding.EncodeToString(payload), nil
}

func DecryptSecret(value string) (string, error) {
	if value == "" {
		return "", nil
	}
	if !strings.HasPrefix(value, secretPrefix) {
		// Backward compatibility for manually seeded plaintext values.
		return value, nil
	}
	raw, err := base64.RawStdEncoding.DecodeString(strings.TrimPrefix(value, secretPrefix))
	if err != nil {
		return "", err
	}
	block, err := aes.NewCipher(secretKey())
	if err != nil {
		return "", err
	}
	gcm, err := cipher.NewGCM(block)
	if err != nil {
		return "", err
	}
	if len(raw) < gcm.NonceSize() {
		return "", errors.New("encrypted storage secret is invalid")
	}
	plain, err := gcm.Open(nil, raw[:gcm.NonceSize()], raw[gcm.NonceSize():], nil)
	if err != nil {
		return "", err
	}
	return string(plain), nil
}

func StorageEnabled() bool {
	return settings.GetBool(settings.FileStorageEnabled)
}

func InputTransferEnabled() bool {
	return StorageEnabled() && settings.GetBool(settings.InputTransferEnabled)
}

func OutputTransferEnabled() bool {
	return StorageEnabled() && settings.GetBool(settings.OutputTransferEnabled)
}

func MaxFileBytes() int64 {
	mb := settings.GetInt(settings.FileStorageMaxFileMB, 256)
	if mb <= 0 {
		mb = 256
	}
	return int64(mb) << 20
}

func BackendClient(backend *customstore.CustomStorageBackend) (*S3Client, error) {
	if backend == nil {
		return nil, errors.New("storage backend is nil")
	}
	accessKey, err := DecryptSecret(backend.AccessKey)
	if err != nil {
		return nil, fmt.Errorf("decrypt access key: %w", err)
	}
	secretKey, err := DecryptSecret(backend.SecretKey)
	if err != nil {
		return nil, fmt.Errorf("decrypt secret key: %w", err)
	}
	ttl := backend.PresignTTLSeconds
	if ttl <= 0 {
		ttl = 900
	}
	return NewS3Client(S3Config{
		Endpoint:          backend.Endpoint,
		Bucket:            backend.Bucket,
		Region:            backend.Region,
		AccessKey:         accessKey,
		SecretKey:         secretKey,
		Prefix:            backend.Prefix,
		PathStyle:         backend.PathStyle,
		PresignTTLSeconds: ttl,
	})
}

type RouteContext struct {
	ChannelID   int
	ChannelType int
	PluginKey   string
	ModelName   string
	Group       string
}

func routeMatches(route customstore.CustomStorageRoute, ctx RouteContext) bool {
	switch strings.ToLower(strings.TrimSpace(route.MatchType)) {
	case "", "default":
		return true
	case "channel_id":
		return strings.TrimSpace(route.MatchValue) == strconv.Itoa(ctx.ChannelID)
	case "channel_type":
		return strings.TrimSpace(route.MatchValue) == strconv.Itoa(ctx.ChannelType)
	case "plugin":
		return ctx.PluginKey != "" && strings.EqualFold(strings.TrimSpace(route.MatchValue), ctx.PluginKey)
	case "model":
		return ctx.ModelName != "" && strings.EqualFold(strings.TrimSpace(route.MatchValue), ctx.ModelName)
	case "group":
		return ctx.Group != "" && strings.EqualFold(strings.TrimSpace(route.MatchValue), ctx.Group)
	default:
		return false
	}
}

func SelectBackend(ctx RouteContext) (*customstore.CustomStorageBackend, error) {
	if !StorageEnabled() || model.DB == nil {
		return nil, nil
	}
	var backends []customstore.CustomStorageBackend
	if err := model.DB.Where("enabled = ?", true).Order("id ASC").Find(&backends).Error; err != nil {
		return nil, err
	}
	if len(backends) == 0 {
		return nil, nil
	}
	byID := make(map[int]*customstore.CustomStorageBackend, len(backends))
	for i := range backends {
		byID[backends[i].ID] = &backends[i]
	}
	var routes []customstore.CustomStorageRoute
	if err := model.DB.Where("enabled = ?", true).Order("priority ASC, id ASC").Find(&routes).Error; err == nil {
		for _, route := range routes {
			if !routeMatches(route, ctx) {
				continue
			}
			if backend := byID[route.BackendID]; backend != nil {
				return backend, nil
			}
		}
	}
	// No explicit route matched: use the first enabled backend as the default.
	return &backends[0], nil
}

func BackendByID(id int) (*customstore.CustomStorageBackend, error) {
	if id <= 0 || model.DB == nil {
		return nil, errors.New("storage backend not found")
	}
	var backend customstore.CustomStorageBackend
	if err := model.DB.First(&backend, id).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("storage backend not found")
		}
		return nil, err
	}
	return &backend, nil
}

func SanitizedBackend(backend customstore.CustomStorageBackend) gin.H {
	return gin.H{
		"id":                  backend.ID,
		"name":                backend.Name,
		"provider":            backend.Provider,
		"region_label":        backend.RegionLabel,
		"endpoint":            backend.Endpoint,
		"bucket":              backend.Bucket,
		"region":              backend.Region,
		"prefix":              backend.Prefix,
		"public_base_url":     backend.PublicBaseURL,
		"path_style":          backend.PathStyle,
		"presign_ttl_seconds": backend.PresignTTLSeconds,
		"enabled":             backend.Enabled,
		"has_access_key":      backend.AccessKey != "",
		"has_secret_key":      backend.SecretKey != "",
		"created_at":          backend.CreatedAt,
		"updated_at":          backend.UpdatedAt,
	}
}

func assetSigningMessage(assetID int64, expires int64) []byte {
	return []byte(fmt.Sprintf("custom-asset:v1:%d:%d", assetID, expires))
}

func IssueAssetToken(assetID int64, expires int64) string {
	mac := hmac.New(sha256.New, []byte(common.CryptoSecret))
	_, _ = mac.Write(assetSigningMessage(assetID, expires))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func VerifyAssetToken(assetID int64, expires int64, token string) bool {
	if assetID <= 0 || expires <= time.Now().Unix() || token == "" {
		return false
	}
	expected := IssueAssetToken(assetID, expires)
	return hmac.Equal([]byte(expected), []byte(token))
}

func PublicAssetBaseURL() string {
	base := strings.TrimSpace(system_setting.TaskPublicAddress)
	if base == "" {
		base = strings.TrimSpace(system_setting.ServerAddress)
	}
	if base == "" {
		return ""
	}
	if err := service.ValidateTaskArtifactBaseURL(base); err != nil {
		return ""
	}
	return strings.TrimRight(base, "/")
}

func BuildAssetPublicURL(assetID int64) string {
	base := PublicAssetBaseURL()
	if base == "" {
		return ""
	}
	expires := time.Now().Add(publicAssetTTL).Unix()
	query := url.Values{}
	query.Set("expires", strconv.FormatInt(expires, 10))
	query.Set("token", IssueAssetToken(assetID, expires))
	return base + "/assets/" + strconv.FormatInt(assetID, 10) + "?" + query.Encode()
}

func AssetURL(asset *customstore.CustomFileAsset, backend *customstore.CustomStorageBackend) string {
	if asset == nil || backend == nil {
		return ""
	}
	if publicURL := BuildAssetPublicURL(int64(asset.ID)); publicURL != "" {
		return publicURL
	}
	client, err := BackendClient(backend)
	if err != nil {
		return ""
	}
	ttl := time.Duration(backend.PresignTTLSeconds) * time.Second
	if ttl <= 0 {
		ttl = 15 * time.Minute
	}
	urlString, err := client.PresignGetURL(asset.ObjectKey, ttl, backend.PublicBaseURL)
	if err != nil {
		return ""
	}
	return urlString
}

func randomHex(n int) string {
	buf := make([]byte, n)
	if _, err := rand.Read(buf); err != nil {
		return strconv.FormatInt(time.Now().UnixNano(), 16)
	}
	return hex.EncodeToString(buf)
}

func objectKeyFor(direction, name, mimeType string, sha string) string {
	ext := extensionFor(name, mimeType)
	day := time.Now().UTC().Format("20060102")
	short := sha
	if len(short) > 24 {
		short = short[:24]
	}
	if short == "" {
		short = randomHex(8)
	}
	prefix := "inputs"
	if direction == "output" {
		prefix = "outputs"
	}
	return fmt.Sprintf("%s/%s/%s%s", prefix, day, short, ext)
}

func extensionFor(name, mimeType string) string {
	if idx := strings.LastIndex(name, "."); idx >= 0 && idx+1 < len(name) {
		ext := strings.ToLower(name[idx:])
		if len(ext) <= 8 && !strings.ContainsAny(ext, "/\\") {
			return ext
		}
	}
	mimeType = strings.ToLower(strings.TrimSpace(strings.Split(mimeType, ";")[0]))
	switch mimeType {
	case "image/png":
		return ".png"
	case "image/jpeg":
		return ".jpg"
	case "image/webp":
		return ".webp"
	case "image/gif":
		return ".gif"
	case "video/mp4":
		return ".mp4"
	case "video/webm":
		return ".webm"
	case "video/quicktime":
		return ".mov"
	case "audio/mpeg", "audio/mp3":
		return ".mp3"
	case "audio/wav", "audio/x-wav":
		return ".wav"
	case "application/pdf":
		return ".pdf"
	default:
		if strings.HasPrefix(mimeType, "image/") {
			return "." + strings.TrimPrefix(mimeType, "image/")
		}
		if strings.HasPrefix(mimeType, "video/") {
			return "." + strings.TrimPrefix(mimeType, "video/")
		}
		return ""
	}
}

func DetectMime(name, headerMime string, data []byte) string {
	headerMime = strings.TrimSpace(strings.Split(headerMime, ";")[0])
	if headerMime != "" && headerMime != "application/octet-stream" {
		return headerMime
	}
	if ext := strings.ToLower(path.Ext(name)); ext != "" {
		switch ext {
		case ".png":
			return "image/png"
		case ".jpg", ".jpeg":
			return "image/jpeg"
		case ".webp":
			return "image/webp"
		case ".gif":
			return "image/gif"
		case ".mp4":
			return "video/mp4"
		case ".mov":
			return "video/quicktime"
		case ".webm":
			return "video/webm"
		case ".mp3":
			return "audio/mpeg"
		case ".wav":
			return "audio/wav"
		case ".pdf":
			return "application/pdf"
		}
	}
	if len(data) > 0 {
		detected := http.DetectContentType(data)
		if idx := strings.Index(detected, ";"); idx >= 0 {
			detected = strings.TrimSpace(detected[:idx])
		}
		if detected != "" && detected != "application/octet-stream" {
			return detected
		}
	}
	return "application/octet-stream"
}

func storeAsset(ctx context.Context, route RouteContext, direction, taskID, artifactKey, name, mimeType, sourceType, sourceURL string, userID int, requestID string, data []byte) (*customstore.CustomFileAsset, *customstore.CustomStorageBackend, error) {
	backend, err := SelectBackend(route)
	if err != nil || backend == nil {
		if err != nil {
			return nil, nil, err
		}
		return nil, nil, errors.New("no enabled storage backend")
	}
	if int64(len(data)) > MaxFileBytes() {
		return nil, nil, fmt.Errorf("file size %d exceeds configured limit %d", len(data), MaxFileBytes())
	}
	client, err := BackendClient(backend)
	if err != nil {
		return nil, nil, err
	}
	sum := sha256.Sum256(data)
	sha := hex.EncodeToString(sum[:])
	if mimeType == "" {
		mimeType = DetectMime(name, "", data)
	}
	objectKey := objectKeyFor(direction, name, mimeType, sha)
	if err := client.PutObject(ctx, objectKey, bytes.NewReader(data), int64(len(data)), mimeType, sha); err != nil {
		return nil, nil, err
	}
	now := common.GetTimestamp()
	asset := customstore.CustomFileAsset{
		UserID:      userID,
		RequestID:   requestID,
		TaskID:      taskID,
		Direction:   direction,
		ChannelID:   route.ChannelID,
		ChannelType: route.ChannelType,
		PluginKey:   route.PluginKey,
		ModelName:   route.ModelName,
		ArtifactKey: artifactKey,
		BackendID:   backend.ID,
		Bucket:      backend.Bucket,
		ObjectKey:   objectKey,
		MimeType:    mimeType,
		Size:        int64(len(data)),
		SHA256:      sha,
		SourceType:  sourceType,
		SourceURL:   sourceURL,
		Status:      "stored",
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	if model.DB != nil {
		if err := model.DB.Create(&asset).Error; err != nil {
			_ = client.DeleteObject(ctx, objectKey)
			return nil, nil, err
		}
	}
	return &asset, backend, nil
}

func ServeAsset(c *gin.Context, asset *customstore.CustomFileAsset, backend *customstore.CustomStorageBackend) error {
	if c == nil || asset == nil || backend == nil {
		return errors.New("asset is unavailable")
	}
	client, err := BackendClient(backend)
	if err != nil {
		return err
	}
	rangeHeader := strings.TrimSpace(c.GetHeader("Range"))
	if c.Request.Method == http.MethodHead {
		rangeHeader = ""
	}
	resp, err := client.GetObject(c.Request.Context(), asset.ObjectKey, rangeHeader)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusNotFound {
		return errors.New("asset object not found")
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 && resp.StatusCode != http.StatusPartialContent {
		return responseError(resp)
	}
	mimeType := asset.MimeType
	if mimeType == "" {
		mimeType = resp.Header.Get("Content-Type")
	}
	if mimeType == "" {
		mimeType = "application/octet-stream"
	}
	c.Header("Content-Type", mimeType)
	if value := resp.Header.Get("Content-Length"); value != "" {
		c.Header("Content-Length", value)
	}
	if value := resp.Header.Get("Content-Range"); value != "" {
		c.Header("Content-Range", value)
	}
	if value := resp.Header.Get("Accept-Ranges"); value != "" {
		c.Header("Accept-Ranges", value)
	} else {
		c.Header("Accept-Ranges", "bytes")
	}
	if value := resp.Header.Get("Last-Modified"); value != "" {
		c.Header("Last-Modified", value)
	}
	if value := resp.Header.Get("ETag"); value != "" {
		c.Header("ETag", value)
	}
	c.Header("Cache-Control", "private, max-age=300")
	c.Status(resp.StatusCode)
	if c.Request.Method != http.MethodHead {
		_, err = io.Copy(c.Writer, resp.Body)
		return err
	}
	return nil
}
