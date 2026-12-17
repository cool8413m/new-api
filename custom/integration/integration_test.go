package integration

import (
	"archive/zip"
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/QuantumNous/new-api/pluginkit"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func readZipEntries(t *testing.T, data []byte) map[string][]byte {
	t.Helper()
	reader, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	require.NoError(t, err)
	entries := make(map[string][]byte, len(reader.File))
	for _, file := range reader.File {
		handle, openErr := file.Open()
		require.NoError(t, openErr)
		content, readErr := io.ReadAll(handle)
		require.NoError(t, handle.Close())
		require.NoError(t, readErr)
		entries[file.Name] = content
	}
	return entries
}

func TestPluginTemplateArchiveContainsValidStarterAndSDK(t *testing.T) {
	data, err := TemplateArchive()
	require.NoError(t, err)
	entries := readZipEntries(t, data)
	for _, name := range []string{"plugin.js", "fixture.json", "README.md", "sdk/newapi-plugin-v1.d.ts", "sdk/v1.schema.json"} {
		assert.NotEmpty(t, entries[name], "missing archive entry %s", name)
	}
	assert.NotContains(t, string(entries["plugin.js"]), "TODO")
	assert.Contains(t, string(entries["sdk/newapi-plugin-v1.d.ts"]), "interface DriverContext")
	assert.Contains(t, string(entries["sdk/v1.schema.json"]), "apiVersion")

	report, err := pluginkit.ReplayFixture(context.Background(), string(entries["plugin.js"]), entries["fixture.json"])
	require.NoError(t, err)
	assert.Equal(t, report.Total, report.Passed)
	assert.GreaterOrEqual(t, report.Passed, 5)
}

func TestPluginSDKArchive(t *testing.T) {
	data, err := SDKArchive()
	require.NoError(t, err)
	entries := readZipEntries(t, data)
	assert.Contains(t, entries, "README.md")
	assert.Contains(t, entries, "newapi-plugin-v1.d.ts")
	assert.Contains(t, entries, "v1.schema.json")
	assert.NotContains(t, entries, "plugin.js")
}

func TestBuildOverviewAndRequestBaseURL(t *testing.T) {
	overview := BuildOverview("https://gateway.example/", "https://configured.example", "1.2.3")
	assert.Equal(t, "https://gateway.example", overview.BaseURL)
	assert.Equal(t, "https://gateway.example/v1", overview.OpenAIBaseURL)
	assert.Equal(t, "https://gateway.example/v1/models", overview.ModelsURL)
	assert.Equal(t, "1.2.3", overview.Version)
	assert.Equal(t, 1, overview.PluginSDK.APIVersion)
	assert.NotEmpty(t, overview.Endpoints)

	fallback := BuildOverview("", "https://configured.example/", "")
	assert.Equal(t, "https://configured.example", fallback.BaseURL)

	gin.SetMode(gin.TestMode)
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodGet, "http://internal.example/api/custom/integration/overview", nil)
	c.Request.Host = "panel.example"
	c.Request.Header.Set("X-Forwarded-Proto", "https")
	c.Request.Header.Set("X-Forwarded-Host", "api.example, proxy.local")
	assert.Equal(t, "https://api.example", RequestBaseURL(c))
}
