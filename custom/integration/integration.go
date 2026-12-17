package integration

import (
	"archive/zip"
	"bytes"
	"embed"
	"fmt"
	"io/fs"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/pluginkit"
	"github.com/gin-gonic/gin"
)

//go:embed assets/plugin.js assets/fixture.json assets/template-README.md assets/sdk-README.md
var assets embed.FS

var validHostPattern = regexp.MustCompile(`^[A-Za-z0-9.\-:\[\]]+$`)

type Endpoint struct {
	ID       string `json:"id"`
	Method   string `json:"method"`
	Path     string `json:"path"`
	Protocol string `json:"protocol"`
}

type PluginSDKInfo struct {
	APIVersion     int    `json:"api_version"`
	TemplateURL    string `json:"template_url"`
	SDKURL         string `json:"sdk_url"`
	TemplateFile   string `json:"template_file"`
	SDKFile        string `json:"sdk_file"`
	ContractTypes  string `json:"contract_types"`
	ManifestSchema string `json:"manifest_schema"`
}

type Overview struct {
	BaseURL          string        `json:"base_url"`
	ServerAddress    string        `json:"server_address"`
	Version          string        `json:"version"`
	OpenAIBaseURL    string        `json:"openai_base_url"`
	AnthropicBaseURL string        `json:"anthropic_base_url"`
	GeminiBaseURL    string        `json:"gemini_base_url"`
	ModelsURL        string        `json:"models_url"`
	Endpoints        []Endpoint    `json:"endpoints"`
	PluginSDK        PluginSDKInfo `json:"plugin_sdk"`
}

var endpoints = []Endpoint{
	{ID: "openai_chat", Method: http.MethodPost, Path: "/v1/chat/completions", Protocol: "OpenAI Chat Completions"},
	{ID: "openai_responses", Method: http.MethodPost, Path: "/v1/responses", Protocol: "OpenAI Responses"},
	{ID: "claude_messages", Method: http.MethodPost, Path: "/v1/messages", Protocol: "Anthropic Messages"},
	{ID: "embeddings", Method: http.MethodPost, Path: "/v1/embeddings", Protocol: "OpenAI Embeddings"},
	{ID: "images", Method: http.MethodPost, Path: "/v1/images/generations", Protocol: "OpenAI Images"},
	{ID: "audio", Method: http.MethodPost, Path: "/v1/audio/speech", Protocol: "OpenAI Audio"},
	{ID: "rerank", Method: http.MethodPost, Path: "/v1/rerank", Protocol: "Rerank"},
	{ID: "models", Method: http.MethodGet, Path: "/v1/models", Protocol: "OpenAI Models"},
	{ID: "gemini", Method: http.MethodPost, Path: "/v1beta/models/:model:generateContent", Protocol: "Gemini generateContent"},
	{ID: "task_submit", Method: http.MethodPost, Path: "/v1/tasks/:pluginKey", Protocol: "Task Plugin submit"},
	{ID: "task_query", Method: http.MethodGet, Path: "/v1/tasks/:taskId", Protocol: "Task Plugin status"},
	{ID: "task_artifacts", Method: http.MethodGet, Path: "/v1/tasks/:taskId/artifacts", Protocol: "Task Plugin artifacts"},
}

func BuildOverview(baseURL, serverAddress, version string) Overview {
	base := strings.TrimRight(strings.TrimSpace(baseURL), "/")
	if base == "" {
		base = strings.TrimRight(strings.TrimSpace(serverAddress), "/")
	}
	if base == "" {
		base = "http://localhost:3000"
	}
	items := append([]Endpoint(nil), endpoints...)
	return Overview{
		BaseURL:          base,
		ServerAddress:    strings.TrimSpace(serverAddress),
		Version:          version,
		OpenAIBaseURL:    base + "/v1",
		AnthropicBaseURL: base,
		GeminiBaseURL:    base,
		ModelsURL:        base + "/v1/models",
		Endpoints:        items,
		PluginSDK: PluginSDKInfo{
			APIVersion:     1,
			TemplateURL:    "/api/custom/integration/plugin-template",
			SDKURL:         "/api/custom/integration/plugin-sdk",
			TemplateFile:   "newapi-plugin-template.zip",
			SDKFile:        "newapi-plugin-sdk.zip",
			ContractTypes:  "newapi-plugin-v1.d.ts",
			ManifestSchema: "v1.schema.json",
		},
	}
}

func firstHeaderValue(value string) string {
	value, _, _ = strings.Cut(value, ",")
	return strings.TrimSpace(value)
}

func RequestBaseURL(c *gin.Context) string {
	if c == nil || c.Request == nil {
		return ""
	}
	scheme := "http"
	if c.Request.TLS != nil {
		scheme = "https"
	}
	if proto := strings.ToLower(firstHeaderValue(c.GetHeader("X-Forwarded-Proto"))); proto == "http" || proto == "https" {
		scheme = proto
	}
	host := firstHeaderValue(c.GetHeader("X-Forwarded-Host"))
	if host == "" {
		host = strings.TrimSpace(c.Request.Host)
	}
	if host == "" || !validHostPattern.MatchString(host) {
		return ""
	}
	return scheme + "://" + host
}

type archiveFile struct {
	name    string
	content []byte
}

func sdkArchiveFiles() []archiveFile {
	return []archiveFile{
		{name: "newapi-plugin-v1.d.ts", content: []byte(pluginkit.TypeDeclarations())},
		{name: "v1.schema.json", content: pluginkit.JSONSchema()},
	}
}

func buildArchive(files []archiveFile) ([]byte, error) {
	var buffer bytes.Buffer
	writer := zip.NewWriter(&buffer)
	for _, file := range files {
		header := &zip.FileHeader{Name: file.name, Method: zip.Deflate}
		header.Modified = time.Unix(1700000000, 0).UTC()
		entry, err := writer.CreateHeader(header)
		if err != nil {
			return nil, fmt.Errorf("create zip entry %s: %w", file.name, err)
		}
		if _, err := entry.Write(file.content); err != nil {
			return nil, fmt.Errorf("write zip entry %s: %w", file.name, err)
		}
	}
	if err := writer.Close(); err != nil {
		return nil, err
	}
	return buffer.Bytes(), nil
}

func readAsset(name string) ([]byte, error) {
	data, err := fs.ReadFile(assets, "assets/"+name)
	if err != nil {
		return nil, fmt.Errorf("read embedded asset %s: %w", name, err)
	}
	return data, nil
}

func TemplateArchive() ([]byte, error) {
	pluginSource, err := readAsset("plugin.js")
	if err != nil {
		return nil, err
	}
	fixture, err := readAsset("fixture.json")
	if err != nil {
		return nil, err
	}
	readme, err := readAsset("template-README.md")
	if err != nil {
		return nil, err
	}
	files := []archiveFile{
		{name: "plugin.js", content: pluginSource},
		{name: "fixture.json", content: fixture},
		{name: "README.md", content: readme},
	}
	for _, sdkFile := range sdkArchiveFiles() {
		files = append(files, archiveFile{name: "sdk/" + sdkFile.name, content: sdkFile.content})
	}
	return buildArchive(files)
}

func SDKArchive() ([]byte, error) {
	readme, err := readAsset("sdk-README.md")
	if err != nil {
		return nil, err
	}
	files := []archiveFile{{name: "README.md", content: readme}}
	files = append(files, sdkArchiveFiles()...)
	return buildArchive(files)
}
