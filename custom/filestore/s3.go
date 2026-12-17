package filestore

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

const emptyPayloadSHA256 = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

type S3Config struct {
	Endpoint          string
	Bucket            string
	Region            string
	AccessKey         string
	SecretKey         string
	Prefix            string
	PathStyle         bool
	PresignTTLSeconds int
}

type S3Client struct {
	cfg      S3Config
	endpoint *url.URL
	client   *http.Client
}

func NewS3Client(cfg S3Config) (*S3Client, error) {
	endpoint := strings.TrimSpace(cfg.Endpoint)
	if endpoint == "" {
		return nil, errors.New("storage endpoint is required")
	}
	if !strings.Contains(endpoint, "://") {
		endpoint = "https://" + endpoint
	}
	parsed, err := url.Parse(endpoint)
	if err != nil || parsed == nil || parsed.Host == "" {
		return nil, errors.New("invalid storage endpoint")
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return nil, errors.New("storage endpoint must use http or https")
	}
	if parsed.User != nil {
		return nil, errors.New("storage endpoint must not contain userinfo")
	}
	if strings.TrimSpace(cfg.Bucket) == "" {
		return nil, errors.New("storage bucket is required")
	}
	if strings.TrimSpace(cfg.Region) == "" {
		cfg.Region = "us-east-1"
	}
	if cfg.PresignTTLSeconds <= 0 {
		cfg.PresignTTLSeconds = 900
	}
	parsed.Path = strings.TrimRight(parsed.Path, "/")
	return &S3Client{
		cfg:      cfg,
		endpoint: parsed,
		client: &http.Client{
			Timeout: 5 * time.Minute,
		},
	}, nil
}

func (c *S3Client) objectKey(key string) string {
	key = strings.TrimLeft(strings.TrimSpace(key), "/")
	prefix := strings.Trim(c.cfg.Prefix, "/")
	if prefix == "" {
		return key
	}
	if key == "" {
		return prefix
	}
	return prefix + "/" + key
}

func awsEncode(value string, safe string) string {
	var b strings.Builder
	for i := 0; i < len(value); i++ {
		ch := value[i]
		if (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') ||
			strings.ContainsRune("-_.~", rune(ch)) || strings.ContainsRune(safe, rune(ch)) {
			b.WriteByte(ch)
			continue
		}
		fmt.Fprintf(&b, "%%%02X", ch)
	}
	return b.String()
}

func encodeS3Path(path string) string {
	if path == "" {
		return "/"
	}
	parts := strings.Split(path, "/")
	for i, part := range parts {
		parts[i] = awsEncode(part, "")
	}
	out := strings.Join(parts, "/")
	if !strings.HasPrefix(out, "/") {
		out = "/" + out
	}
	return out
}

func canonicalQuery(values url.Values) string {
	if len(values) == 0 {
		return ""
	}
	keys := make([]string, 0, len(values))
	for key := range values {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	var parts []string
	for _, key := range keys {
		vals := values[key]
		if len(vals) == 0 {
			vals = []string{""}
		}
		for _, value := range vals {
			parts = append(parts, awsEncode(key, "")+"="+awsEncode(value, ""))
		}
	}
	return strings.Join(parts, "&")
}

func (c *S3Client) buildURL(key string, query url.Values) (*url.URL, error) {
	bucket := c.cfg.Bucket
	key = c.objectKey(key)
	var host string
	var basePath string
	basePath = strings.TrimRight(c.endpoint.Path, "/")
	if c.cfg.PathStyle {
		host = c.endpoint.Host
		basePath = basePath + "/" + bucket
	} else {
		host = bucket + "." + c.endpoint.Host
	}
	path := basePath
	if key != "" {
		path += "/" + key
	}
	escapedPath := encodeS3Path(path)
	u := &url.URL{
		Scheme:   c.endpoint.Scheme,
		Host:     host,
		Path:     path,
		RawPath:  escapedPath,
		RawQuery: canonicalQuery(query),
	}
	// Ensure RawPath is accepted by net/url; otherwise fall back to Path.
	if decoded, err := url.PathUnescape(escapedPath); err != nil || decoded != path {
		u.RawPath = ""
	}
	if query == nil {
		u.RawQuery = ""
	} else {
		u.RawQuery = canonicalQuery(query)
	}
	return u, nil
}

func hmacSHA256(key []byte, value string) []byte {
	mac := hmac.New(sha256.New, key)
	_, _ = mac.Write([]byte(value))
	return mac.Sum(nil)
}

func (c *S3Client) signingKey(day string) []byte {
	kDate := hmacSHA256([]byte("AWS4"+c.cfg.SecretKey), day)
	kRegion := hmacSHA256(kDate, c.cfg.Region)
	kService := hmacSHA256(kRegion, "s3")
	return hmacSHA256(kService, "aws4_request")
}

func (c *S3Client) signRequest(req *http.Request, payloadHash string, now time.Time) {
	amzDate := now.UTC().Format("20060102T150405Z")
	day := now.UTC().Format("20060102")
	req.Header.Set("X-Amz-Date", amzDate)
	req.Header.Set("X-Amz-Content-Sha256", payloadHash)
	host := req.URL.Host
	if req.Host != "" {
		host = req.Host
	}
	canonicalHeaders := "host:" + strings.ToLower(host) + "\n" +
		"x-amz-content-sha256:" + payloadHash + "\n" +
		"x-amz-date:" + amzDate + "\n"
	signedHeaders := "host;x-amz-content-sha256;x-amz-date"
	canonicalURI := req.URL.EscapedPath()
	if canonicalURI == "" {
		canonicalURI = "/"
	}
	canonicalRequest := strings.Join([]string{
		req.Method,
		canonicalURI,
		canonicalQuery(req.URL.Query()),
		canonicalHeaders,
		signedHeaders,
		payloadHash,
	}, "\n")
	scope := day + "/" + c.cfg.Region + "/s3/aws4_request"
	stringToSign := "AWS4-HMAC-SHA256\n" + amzDate + "\n" + scope + "\n" + sha256Hex([]byte(canonicalRequest))
	signature := hex.EncodeToString(hmacSHA256(c.signingKey(day), stringToSign))
	req.Header.Set("Authorization", fmt.Sprintf(
		"AWS4-HMAC-SHA256 Credential=%s/%s, SignedHeaders=%s, Signature=%s",
		c.cfg.AccessKey, scope, signedHeaders, signature,
	))
}

func sha256Hex(data []byte) string {
	sum := sha256.Sum256(data)
	return hex.EncodeToString(sum[:])
}

func (c *S3Client) newRequest(ctx context.Context, method, key string, query url.Values, body io.Reader, size int64) (*http.Request, error) {
	u, err := c.buildURL(key, query)
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, method, u.String(), body)
	if err != nil {
		return nil, err
	}
	if size >= 0 {
		req.ContentLength = size
	}
	return req, nil
}

func (c *S3Client) do(req *http.Request, payloadHash string) (*http.Response, error) {
	if payloadHash == "" {
		payloadHash = emptyPayloadSHA256
	}
	c.signRequest(req, payloadHash, time.Now())
	resp, err := c.client.Do(req)
	if err != nil {
		return nil, err
	}
	return resp, nil
}

func responseError(resp *http.Response) error {
	defer resp.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	text := strings.TrimSpace(string(body))
	if text == "" {
		text = resp.Status
	}
	return fmt.Errorf("storage request failed: status=%d body=%s", resp.StatusCode, text)
}

func (c *S3Client) PutObject(ctx context.Context, key string, body io.Reader, size int64, contentType, payloadSHA256 string) error {
	if payloadSHA256 == "" {
		payloadSHA256 = emptyPayloadSHA256
	}
	req, err := c.newRequest(ctx, http.MethodPut, key, nil, body, size)
	if err != nil {
		return err
	}
	if contentType != "" {
		req.Header.Set("Content-Type", contentType)
	}
	resp, err := c.do(req, payloadSHA256)
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return responseError(resp)
	}
	resp.Body.Close()
	return nil
}

func (c *S3Client) GetObject(ctx context.Context, key string, rangeHeader string) (*http.Response, error) {
	req, err := c.newRequest(ctx, http.MethodGet, key, nil, nil, -1)
	if err != nil {
		return nil, err
	}
	if rangeHeader != "" {
		req.Header.Set("Range", rangeHeader)
	}
	return c.do(req, emptyPayloadSHA256)
}

func (c *S3Client) DeleteObject(ctx context.Context, key string) error {
	req, err := c.newRequest(ctx, http.MethodDelete, key, nil, nil, -1)
	if err != nil {
		return err
	}
	resp, err := c.do(req, emptyPayloadSHA256)
	if err != nil {
		return err
	}
	if resp.StatusCode == http.StatusNotFound {
		resp.Body.Close()
		return nil
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return responseError(resp)
	}
	resp.Body.Close()
	return nil
}

func (c *S3Client) Test(ctx context.Context) error {
	query := url.Values{}
	query.Set("list-type", "2")
	query.Set("max-keys", "0")
	req, err := c.newRequest(ctx, http.MethodGet, "", query, nil, -1)
	if err != nil {
		return err
	}
	resp, err := c.do(req, emptyPayloadSHA256)
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return responseError(resp)
	}
	resp.Body.Close()
	return nil
}

func (c *S3Client) PresignGetURL(key string, ttl time.Duration, publicBaseURL string) (string, error) {
	if ttl <= 0 {
		ttl = time.Duration(c.cfg.PresignTTLSeconds) * time.Second
	}
	now := time.Now().UTC()
	amzDate := now.Format("20060102T150405Z")
	day := now.Format("20060102")
	scope := day + "/" + c.cfg.Region + "/s3/aws4_request"
	query := url.Values{}
	query.Set("X-Amz-Algorithm", "AWS4-HMAC-SHA256")
	query.Set("X-Amz-Credential", c.cfg.AccessKey+"/"+scope)
	query.Set("X-Amz-Date", amzDate)
	query.Set("X-Amz-Expires", strconv.Itoa(int(ttl.Seconds())))
	query.Set("X-Amz-SignedHeaders", "host")

	u, err := c.buildURL(key, nil)
	if err != nil {
		return "", err
	}
	host := u.Host
	if strings.TrimSpace(publicBaseURL) != "" {
		base, parseErr := url.Parse(strings.TrimRight(strings.TrimSpace(publicBaseURL), "/"))
		if parseErr == nil && base.Host != "" {
			// If a public base URL is configured, present it to callers while
			// keeping the canonical host used for signing consistent with the
			// public endpoint. This supports reverse-proxied MinIO/S3 setups.
			if base.Host != u.Host {
				u.Scheme = base.Scheme
				u.Host = base.Host
				if base.Path != "" && base.Path != "/" {
					u.Path = strings.TrimRight(base.Path, "/") + u.Path
					u.RawPath = encodeS3Path(u.Path)
				}
				host = base.Host
			}
		}
	}
	canonicalURI := u.EscapedPath()
	if canonicalURI == "" {
		canonicalURI = "/"
	}
	canonicalHeaders := "host:" + strings.ToLower(host) + "\n"
	signedHeaders := "host"
	canonicalRequest := strings.Join([]string{
		http.MethodGet,
		canonicalURI,
		canonicalQuery(query),
		canonicalHeaders,
		signedHeaders,
		"UNSIGNED-PAYLOAD",
	}, "\n")
	stringToSign := "AWS4-HMAC-SHA256\n" + amzDate + "\n" + scope + "\n" + sha256Hex([]byte(canonicalRequest))
	signature := hex.EncodeToString(hmacSHA256(c.signingKey(day), stringToSign))
	query.Set("X-Amz-Signature", signature)
	u.RawQuery = canonicalQuery(query)
	return u.String(), nil
}
