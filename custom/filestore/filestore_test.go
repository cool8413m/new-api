package filestore

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	customsettings "github.com/QuantumNous/new-api/custom/settings"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	hosttypes "github.com/QuantumNous/new-api/types"
	"github.com/gin-gonic/gin"
	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func setupFileStoreTest(t *testing.T) (*gorm.DB, *httptest.Server) {
	t.Helper()
	gin.SetMode(gin.TestMode)
	dsn := fmt.Sprintf("file:custom_filestore_%d?mode=memory&cache=shared", time.Now().UnixNano())
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	require.NoError(t, err)
	require.NoError(t, customstore.Migrate(db))
	previousDB := model.DB
	model.DB = db
	previousSecret := common.CryptoSecret
	common.CryptoSecret = "filestore-test-secret"
	customsettings.Invalidate()
	t.Cleanup(func() {
		model.DB = previousDB
		common.CryptoSecret = previousSecret
		customsettings.Invalidate()
	})
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodPut:
			_, _ = io.Copy(io.Discard, r.Body)
			w.WriteHeader(http.StatusOK)
		case http.MethodGet:
			w.Header().Set("Content-Type", "video/mp4")
			w.Header().Set("Content-Length", "8")
			_, _ = w.Write([]byte("s3-bytes"))
		case http.MethodDelete:
			w.WriteHeader(http.StatusNoContent)
		default:
			w.WriteHeader(http.StatusOK)
		}
	}))
	t.Cleanup(server.Close)
	access, err := EncryptSecret("access")
	require.NoError(t, err)
	secret, err := EncryptSecret("secret")
	require.NoError(t, err)
	require.NoError(t, db.Create(&customstore.CustomStorageBackend{
		Name:              "test-s3",
		Provider:          "s3",
		RegionLabel:       "overseas",
		Endpoint:          server.URL,
		Bucket:            "test-bucket",
		Region:            "us-east-1",
		AccessKey:         access,
		SecretKey:         secret,
		PathStyle:         true,
		PresignTTLSeconds: 900,
		Enabled:           true,
	}).Error)
	return db, server
}

func TestSecretEncryptionRoundTrip(t *testing.T) {
	previous := common.CryptoSecret
	common.CryptoSecret = "secret-test"
	t.Cleanup(func() { common.CryptoSecret = previous })

	encrypted, err := EncryptSecret("my-access-key")
	require.NoError(t, err)
	require.True(t, strings.HasPrefix(encrypted, secretPrefix))
	assert.NotEqual(t, "my-access-key", encrypted)
	decrypted, err := DecryptSecret(encrypted)
	require.NoError(t, err)
	assert.Equal(t, "my-access-key", decrypted)
}

func TestS3ClientPutGetPresign(t *testing.T) {
	_, server := setupFileStoreTest(t)
	client, err := NewS3Client(S3Config{
		Endpoint:  server.URL,
		Bucket:    "test-bucket",
		Region:    "us-east-1",
		AccessKey: "access",
		SecretKey: "secret",
		PathStyle: true,
	})
	require.NoError(t, err)
	require.NoError(t, client.PutObject(context.Background(), "a/b.txt", strings.NewReader("hello"), 5, "text/plain", sha256Hex([]byte("hello"))))
	resp, err := client.GetObject(context.Background(), "a/b.txt", "")
	require.NoError(t, err)
	defer resp.Body.Close()
	assert.Equal(t, http.StatusOK, resp.StatusCode)
	body, err := io.ReadAll(resp.Body)
	require.NoError(t, err)
	assert.Equal(t, "s3-bytes", string(body))
	presigned, err := client.PresignGetURL("a/b.txt", 0, "")
	require.NoError(t, err)
	assert.Contains(t, presigned, "X-Amz-Signature=")
	assert.Contains(t, presigned, "X-Amz-Algorithm=AWS4-HMAC-SHA256")
}

func TestRewriteRequestBodyTransfersDataURLToStorage(t *testing.T) {
	db, server := setupFileStoreTest(t)
	// Ensure public base URL points at the fake storage endpoint; the fake
	// signing is not validated by the test server.
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	body := `{"model":"demo","image":"data:image/png;base64,iVBORw0KGgo="}`
	c.Request = httptest.NewRequest(http.MethodPost, "/v1/images/generations", strings.NewReader(body))
	c.Request.Header.Set("Content-Type", "application/json")
	storage, err := common.CreateBodyStorage([]byte(body))
	require.NoError(t, err)
	channel := &model.Channel{Id: 9, Type: constant.ChannelTypeOpenAI}
	replaced := RewriteRequestBody(c, storage, channel)
	require.NotNil(t, replaced)
	raw, err := replaced.Bytes()
	require.NoError(t, err)
	if base := PublicAssetBaseURL(); base != "" {
		assert.Contains(t, string(raw), base+"/assets/")
	} else {
		assert.Contains(t, string(raw), server.URL)
	}
	assert.Contains(t, string(raw), "token=")
	assert.NotContains(t, string(raw), "data:image/png")

	var asset customstore.CustomFileAsset
	require.NoError(t, db.Where("direction = ?", "input").First(&asset).Error)
	assert.Equal(t, "stored", asset.Status)
	assert.Equal(t, "image", asset.ArtifactKey)
	assert.Equal(t, 9, asset.ChannelID)
	assert.Equal(t, "image/png", asset.MimeType)
}

func TestArtifactStorePersistsResolvesAndServes(t *testing.T) {
	setupFileStoreTest(t)
	store := NewArtifactStore()
	task := &model.Task{
		TaskID:   "task_store_test",
		Platform: "demo",
		UserId:   1,
		Status:   model.TaskStatusSuccess,
	}
	ref, err := store.Persist(context.Background(), task, hosttypes.TaskArtifact{
		Key: "video", Type: "video", MimeType: "video/mp4",
	}, strings.NewReader("persisted"))
	require.NoError(t, err)
	require.NotNil(t, ref)
	assert.Equal(t, int64(9), ref.Size)

	resolved, err := store.Resolve(task, "video")
	require.NoError(t, err)
	require.NotNil(t, resolved)
	assert.Equal(t, ref.ObjectKey, resolved.ObjectKey)

	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodGet, "/v1/tasks/task_store_test/artifacts/video/content", nil)
	require.NoError(t, store.Serve(c, task, resolved))
	assert.Equal(t, http.StatusOK, recorder.Code)
	assert.Equal(t, "s3-bytes", recorder.Body.String())
}
