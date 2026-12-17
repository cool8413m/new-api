package filestore

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relay"
	relaychannel "github.com/QuantumNous/new-api/relay/channel"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/service"
	hosttypes "github.com/QuantumNous/new-api/types"
	"github.com/bytedance/gopkg/util/gopool"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

type ArtifactStore struct{}

func NewArtifactStore() *ArtifactStore {
	return &ArtifactStore{}
}

func (s *ArtifactStore) Enabled() bool {
	return OutputTransferEnabled()
}

func taskRouteContext(task *model.Task) RouteContext {
	ctx := RouteContext{}
	if task == nil {
		return ctx
	}
	ctx.ChannelID = task.ChannelId
	ctx.ModelName = task.Properties.OriginModelName
	if ctx.ModelName == "" && task.PrivateData.BillingContext != nil {
		ctx.ModelName = task.PrivateData.BillingContext.OriginModelName
	}
	ctx.Group = task.Group
	if task.PrivateData.Execution != nil && task.PrivateData.Execution.TaskPlugin != nil {
		ctx.PluginKey = task.PrivateData.Execution.TaskPlugin.Key
	}
	if task.ChannelId > 0 && model.DB != nil {
		if channel, err := model.CacheGetChannel(task.ChannelId); err == nil && channel != nil {
			ctx.ChannelType = channel.Type
		}
	}
	return ctx
}

func (s *ArtifactStore) findStoredAsset(task *model.Task, artifactKey string) (*customstore.CustomFileAsset, error) {
	if task == nil || model.DB == nil {
		return nil, nil
	}
	var asset customstore.CustomFileAsset
	err := model.DB.Where("task_id = ? AND artifact_key = ? AND direction = ? AND status = ?",
		task.TaskID, artifactKey, "output", "stored").Order("id DESC").First(&asset).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &asset, nil
}

func (s *ArtifactStore) Resolve(task *model.Task, artifactKey string) (*service.StoredArtifactRef, error) {
	if !s.Enabled() || task == nil {
		return nil, nil
	}
	asset, err := s.findStoredAsset(task, artifactKey)
	if err != nil || asset == nil {
		return nil, err
	}
	return &service.StoredArtifactRef{
		Backend:   fmt.Sprintf("%d", asset.BackendID),
		Bucket:    asset.Bucket,
		ObjectKey: asset.ObjectKey,
		MimeType:  asset.MimeType,
		Size:      asset.Size,
	}, nil
}

func (s *ArtifactStore) Serve(c *gin.Context, task *model.Task, ref *service.StoredArtifactRef) error {
	if task == nil || ref == nil || model.DB == nil {
		return errors.New("artifact reference is unavailable")
	}
	var asset customstore.CustomFileAsset
	err := model.DB.Where("task_id = ? AND object_key = ? AND direction = ? AND status = ?",
		task.TaskID, ref.ObjectKey, "output", "stored").Order("id DESC").First(&asset).Error
	if err != nil {
		return err
	}
	backend, err := BackendByID(asset.BackendID)
	if err != nil {
		return err
	}
	return ServeAsset(c, &asset, backend)
}

func (s *ArtifactStore) Persist(ctx context.Context, task *model.Task, artifact hosttypes.TaskArtifact, content io.Reader) (*service.StoredArtifactRef, error) {
	if !s.Enabled() || task == nil {
		return nil, service.ErrTaskArtifactStoreDisabled
	}
	limit := MaxFileBytes()
	data, err := io.ReadAll(io.LimitReader(content, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > limit {
		return nil, fmt.Errorf("artifact exceeds size limit of %d bytes", limit)
	}
	asset, _, err := storeAsset(ctx, taskRouteContext(task), "output", task.TaskID, artifact.Key,
		artifact.Key+extensionFor(artifact.Key, artifact.MimeType), artifact.MimeType, "content", "", task.UserId,
		requestIDForTask(task), data)
	if err != nil {
		return nil, err
	}
	return &service.StoredArtifactRef{
		Backend:   fmt.Sprintf("%d", asset.BackendID),
		Bucket:    asset.Bucket,
		ObjectKey: asset.ObjectKey,
		MimeType:  asset.MimeType,
		Size:      asset.Size,
	}, nil
}

func requestIDForTask(task *model.Task) string {
	if task != nil && task.PrivateData.Execution != nil {
		return task.PrivateData.Execution.RequestID
	}
	return ""
}

func initTaskAdaptor(task *model.Task) (relaychannel.TaskAdaptor, error) {
	if task == nil {
		return nil, errors.New("task is nil")
	}
	adaptor := relay.GetTaskAdaptor(task.Platform)
	if adaptor == nil {
		return nil, errors.New("task adaptor is unavailable")
	}
	channel, err := model.CacheGetChannel(task.ChannelId)
	if err != nil {
		return nil, err
	}
	baseURL := channel.GetBaseURL()
	if baseURL == "" {
		baseURL = constant.GetChannelBaseURL(channel.Type)
	}
	info := &relaycommon.RelayInfo{}
	info.ChannelMeta = &relaycommon.ChannelMeta{
		ChannelType:     channel.Type,
		ChannelId:       channel.Id,
		ChannelBaseUrl:  baseURL,
		ChannelSetting:  channel.GetSetting(),
		HeadersOverride: channel.GetHeaderOverride(),
	}
	info.ApiKey = channel.Key
	adaptor.Init(info)
	return adaptor, nil
}

type artifactDownload struct {
	key        string
	mimeType   string
	descriptor *relaychannel.TaskContentRequest
}

func collectTaskArtifacts(ctx context.Context, task *model.Task) []artifactDownload {
	var out []artifactDownload
	if adaptor, err := initTaskAdaptor(task); err == nil {
		if provider, ok := adaptor.(relaychannel.TaskArtifactProvider); ok {
			artifacts, listErr := provider.ListArtifacts(task)
			if listErr == nil {
				for _, artifact := range artifacts {
					download := artifactDownload{key: artifact.Key, mimeType: artifact.MimeType}
					if contentProvider, ok := adaptor.(relaychannel.TaskContentRequestProvider); ok {
						descriptor, buildErr := contentProvider.BuildContentRequest(ctx, task, artifact.Key, relaychannel.TaskArtifactClientRequest{Method: http.MethodGet})
						if buildErr != nil {
							logger.LogWarn(ctx, common.LogText("file storage: build artifact content request failed for task %s key %s: %v", task.TaskID, artifact.Key, buildErr))
							continue
						}
						download.descriptor = descriptor
					}
					if download.descriptor == nil || strings.TrimSpace(download.descriptor.URL) == "" {
						if resultURL := strings.TrimSpace(task.GetResultURL()); resultURL != "" {
							download.descriptor = &relaychannel.TaskContentRequest{URL: resultURL, Method: http.MethodGet, Credentialless: true}
						}
					}
					if download.descriptor != nil && strings.TrimSpace(download.descriptor.URL) != "" {
						out = append(out, download)
					}
				}
			}
		}
	}
	if len(out) == 0 {
		if resultURL := strings.TrimSpace(task.GetResultURL()); resultURL != "" {
			out = append(out, artifactDownload{
				key:      "video",
				mimeType: "",
				descriptor: &relaychannel.TaskContentRequest{
					URL:            resultURL,
					Method:         http.MethodGet,
					Credentialless: true,
				},
			})
		}
	}
	return out
}

func decodeDataURL(raw string) ([]byte, string, error) {
	header, data, ok := strings.Cut(raw, ",")
	if !ok {
		return nil, "", errors.New("invalid data URL")
	}
	mimeType := ""
	if strings.HasPrefix(header, "data:") {
		meta := strings.TrimPrefix(header, "data:")
		meta = strings.TrimSuffix(meta, ";base64")
		if meta != "" {
			mimeType = meta
		}
	}
	if strings.Contains(header, ";base64") {
		decoded, err := base64.StdEncoding.DecodeString(data)
		if err != nil {
			decoded, err = base64.RawStdEncoding.DecodeString(data)
		}
		if err != nil {
			decoded, err = base64.RawURLEncoding.DecodeString(data)
		}
		return decoded, mimeType, err
	}
	decoded, err := url.PathUnescape(data)
	if err != nil {
		return nil, mimeType, err
	}
	return []byte(decoded), mimeType, nil
}

func jsonPathValue(value any, path []any) (string, bool) {
	current := value
	for _, segment := range path {
		switch typed := segment.(type) {
		case string:
			obj, ok := current.(map[string]any)
			if !ok {
				return "", false
			}
			next, exists := obj[typed]
			if !exists {
				return "", false
			}
			current = next
		case float64:
			arr, ok := current.([]any)
			idx := int(typed)
			if !ok || idx < 0 || idx >= len(arr) {
				return "", false
			}
			current = arr[idx]
		case int:
			arr, ok := current.([]any)
			if !ok || typed < 0 || typed >= len(arr) {
				return "", false
			}
			current = arr[typed]
		default:
			return "", false
		}
	}
	text, ok := current.(string)
	if !ok {
		return "", false
	}
	return text, true
}

func fetchArtifact(ctx context.Context, download artifactDownload) ([]byte, string, string, string, error) {
	if download.descriptor == nil {
		return nil, "", "", "", errors.New("artifact descriptor is missing")
	}
	rawURL := strings.TrimSpace(download.descriptor.URL)
	if rawURL == "" {
		return nil, "", "", "", errors.New("artifact URL is empty")
	}
	if strings.HasPrefix(rawURL, "data:") {
		data, mime, err := decodeDataURL(rawURL)
		if err != nil {
			return nil, "", "", "", err
		}
		if download.mimeType == "" {
			download.mimeType = mime
		}
		return data, download.mimeType, "data", "data:", nil
	}
	parsed, err := url.Parse(rawURL)
	if err != nil || (parsed.Scheme != "http" && parsed.Scheme != "https") || parsed.Host == "" {
		return nil, "", "", "", errors.New("artifact URL is invalid")
	}
	method := strings.ToUpper(strings.TrimSpace(download.descriptor.Method))
	if method == "" {
		method = http.MethodGet
	}
	req, err := http.NewRequestWithContext(ctx, method, rawURL, nil)
	if err != nil {
		return nil, "", "", "", err
	}
	for name, value := range download.descriptor.Headers {
		if strings.TrimSpace(name) != "" {
			req.Header.Set(name, value)
		}
	}
	client := service.GetSSRFProtectedHTTPClient()
	resp, err := client.Do(req)
	if err != nil {
		return nil, "", "", "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, "", "", "", fmt.Errorf("artifact download failed: status=%d", resp.StatusCode)
	}
	limit := MaxFileBytes()
	body, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil {
		return nil, "", "", "", err
	}
	if int64(len(body)) > limit {
		return nil, "", "", "", fmt.Errorf("artifact exceeds size limit of %d bytes", limit)
	}
	if len(download.descriptor.ContentPath) > 0 {
		var payload any
		if err := common.Unmarshal(body, &payload); err != nil {
			return nil, "", "", "", err
		}
		value, ok := jsonPathValue(payload, download.descriptor.ContentPath)
		if !ok {
			return nil, "", "", "", errors.New("artifact content path not found")
		}
		data, mime, err := decodeDataURL("data:;base64," + value)
		if err != nil {
			return nil, "", "", "", err
		}
		if download.mimeType == "" {
			download.mimeType = download.descriptor.MimeType
		}
		if download.mimeType == "" {
			download.mimeType = mime
		}
		return data, download.mimeType, "base64", rawURL, nil
	}
	mimeType := download.mimeType
	if mimeType == "" {
		mimeType = download.descriptor.MimeType
	}
	if mimeType == "" {
		mimeType = resp.Header.Get("Content-Type")
	}
	mimeType = DetectMime(parsed.Path, mimeType, body)
	return body, mimeType, "url", rawURL, nil
}

func processTaskOutput(ctx context.Context, task *model.Task) error {
	if task == nil || task.Status != model.TaskStatusSuccess {
		return nil
	}
	downloads := collectTaskArtifacts(ctx, task)
	if len(downloads) == 0 {
		return nil
	}
	route := taskRouteContext(task)
	requestID := requestIDForTask(task)
	var errs []error
	for _, download := range downloads {
		existing, findErr := (&ArtifactStore{}).findStoredAsset(task, download.key)
		if findErr == nil && existing != nil {
			continue
		}
		data, mimeType, sourceType, sourceURL, err := fetchArtifact(ctx, download)
		if err != nil {
			errs = append(errs, fmt.Errorf("artifact %s: %w", download.key, err))
			continue
		}
		if _, _, err := storeAsset(ctx, route, "output", task.TaskID, download.key, download.key, mimeType,
			sourceType, sourceURL, task.UserId, requestID, data); err != nil {
			errs = append(errs, fmt.Errorf("store artifact %s: %w", download.key, err))
		}
	}
	return errors.Join(errs...)
}

func ScheduleTerminalTask(ctx context.Context, task *model.Task) {
	if task == nil || task.Status != model.TaskStatusSuccess || !OutputTransferEnabled() {
		return
	}
	if model.DB == nil || task.TaskID == "" {
		return
	}
	var existing customstore.CustomFileAsset
	if err := model.DB.Where("task_id = ? AND direction = ? AND status = ?", task.TaskID, "output", "stored").
		Limit(1).Find(&existing).Error; err == nil && existing.ID > 0 {
		return
	}
	now := common.GetTimestamp()
	var job customstore.CustomFileTransferJob
	err := model.DB.Where("task_id = ? AND operation = ? AND status IN ?", task.TaskID, "persist_task_output",
		[]string{"pending", "processing"}).Order("id DESC").First(&job).Error
	if err == nil {
		return
	}
	job = customstore.CustomFileTransferJob{
		TaskID:      task.TaskID,
		Operation:   "persist_task_output",
		Status:      "pending",
		MaxAttempts: 3,
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	if err := model.DB.Create(&job).Error; err != nil {
		logger.LogWarn(ctx, common.LogText("file storage: create transfer job failed for task %s: %v", task.TaskID, err))
		return
	}
	taskCopy := *task
	taskCopy.Data = append([]byte(nil), task.Data...)
	gopool.Go(func() {
		runTransferJob(context.Background(), job.ID, &taskCopy)
	})
}

func runTransferJob(ctx context.Context, jobID int, task *model.Task) error {
	if model.DB == nil {
		return errors.New("database is unavailable")
	}
	var job customstore.CustomFileTransferJob
	if err := model.DB.First(&job, jobID).Error; err != nil {
		return err
	}
	now := common.GetTimestamp()
	job.Status = "processing"
	job.Attempts++
	job.UpdatedAt = now
	if err := model.DB.Save(&job).Error; err != nil {
		return err
	}
	if task == nil || task.TaskID == "" {
		task, _, _ = model.GetByOnlyTaskId(job.TaskID)
	}
	var processErr error
	if task == nil {
		processErr = errors.New("task not found")
	} else {
		processErr = processTaskOutput(ctx, task)
	}
	job.UpdatedAt = common.GetTimestamp()
	if processErr != nil {
		job.Status = "failed"
		job.LastError = common.LocalLogPreview(processErr.Error())
	} else {
		job.Status = "succeeded"
		job.LastError = ""
	}
	_ = model.DB.Save(&job).Error
	return processErr
}

func RunTransferJob(jobID int) error {
	var job customstore.CustomFileTransferJob
	if model.DB == nil {
		return errors.New("database is unavailable")
	}
	if err := model.DB.First(&job, jobID).Error; err != nil {
		return err
	}
	task, _, _ := model.GetByOnlyTaskId(job.TaskID)
	return runTransferJob(context.Background(), job.ID, task)
}

func CurrentRequestID(c *gin.Context) string {
	if c == nil {
		return ""
	}
	return c.GetString(common.RequestIdKey)
}

func InputAssetURL(asset *customstore.CustomFileAsset, backend *customstore.CustomStorageBackend) string {
	return AssetURL(asset, backend)
}

var _ service.TaskArtifactStore = (*ArtifactStore)(nil)
