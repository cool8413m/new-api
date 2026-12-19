package customhttp

import (
	"slices"
	"sort"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/pkg/jsplugin"
	"github.com/gin-gonic/gin"
)

type publicModelProtocol struct {
	Protocol  string   `json:"protocol"`
	Path      string   `json:"path,omitempty"`
	QueryPath string   `json:"query_path,omitempty"`
	Supports  []string `json:"supports,omitempty"`
	Media     string   `json:"media,omitempty"`
	Native    bool     `json:"native,omitempty"`
	Provider  string   `json:"provider,omitempty"`
	PluginKey string   `json:"plugin_key,omitempty"`
}

type publicModelProtocols struct {
	ModelName string                `json:"model_name"`
	TaskModel bool                  `json:"task_model"`
	PluginKey string                `json:"plugin_key,omitempty"`
	Protocols []publicModelProtocol `json:"protocols"`
}

var hostProtocolEndpoints = map[string][2]string{
	"openai_responses": {"/v1/responses", "/v1/responses/:response_id"},
	"openai_video":     {"/v1/videos", "/v1/videos/:task_id"},
	"openai_image":     {"/v1/images/generations", ""},
}

func protocolClaimApplies(metaModels []string, claimModels []string, declared string) bool {
	models := claimModels
	if len(models) == 0 {
		models = metaModels
	}
	return slices.Contains(models, declared)
}

func selectNativeRoutes(routes []jsplugin.Route, declared, media string) (jsplugin.Route, jsplugin.Route, bool) {
	var submit, query jsplugin.Route
	for _, route := range routes {
		if len(route.Models) > 0 && !slices.Contains(route.Models, declared) {
			continue
		}
		isImagePath := strings.Contains(strings.ToLower(route.Path), "/images")
		if media == "image" && !isImagePath {
			continue
		}
		if media == "video" && isImagePath {
			continue
		}
		switch route.Type {
		case jsplugin.RouteTypeSubmit:
			if submit.Path == "" {
				submit = route
			}
		case jsplugin.RouteTypeQuery:
			if query.Path == "" {
				query = route
			}
		}
	}
	if submit.Path == "" {
		return jsplugin.Route{}, jsplugin.Route{}, false
	}
	for _, route := range routes {
		if route.Type != jsplugin.RouteTypeQuery {
			continue
		}
		if strings.HasPrefix(route.Path, strings.TrimSuffix(submit.Path, "/")+"/") {
			query = route
			break
		}
	}
	return submit, query, true
}

func buildPublicModelProtocols(generation *jsplugin.RoutingGeneration, modelName string) publicModelProtocols {
	result := publicModelProtocols{
		ModelName: modelName,
		Protocols: []publicModelProtocol{},
	}
	if generation == nil || strings.TrimSpace(modelName) == "" {
		return result
	}

	seen := map[string]struct{}{}
	add := func(protocol publicModelProtocol) {
		key := protocol.Protocol + "|" + protocol.Path + "|" + protocol.PluginKey
		if _, exists := seen[key]; exists {
			return
		}
		seen[key] = struct{}{}
		result.Protocols = append(result.Protocols, protocol)
	}

	for _, plugin := range generation.Plugins() {
		if plugin == nil || !plugin.Meta.HasTaskPart() {
			continue
		}
		_, declared, ok := model.ResolveTaskPluginModel(generation, modelName, plugin.Meta.Models)
		if !ok {
			continue
		}
		hasVideo, hasImage := false, false
		for _, claim := range plugin.Meta.Protocols {
			if !protocolClaimApplies(plugin.Meta.Models, claim.Models, declared) {
				continue
			}
			if claim.Name == "openai_video" {
				hasVideo = true
			}
			if claim.Name == "openai_image" {
				hasImage = true
			}
		}
		media := "task"
		if hasVideo {
			media = "video"
		} else if hasImage {
			media = "image"
		}

		for _, claim := range plugin.Meta.Protocols {
			if !protocolClaimApplies(plugin.Meta.Models, claim.Models, declared) {
				continue
			}
			endpoint, known := hostProtocolEndpoints[claim.Name]
			if !known {
				continue
			}
			protocolMedia := media
			if claim.Name == "openai_video" {
				protocolMedia = "video"
			} else if claim.Name == "openai_image" {
				protocolMedia = "image"
			}
			add(publicModelProtocol{
				Protocol:  claim.Name,
				Path:      endpoint[0],
				QueryPath: endpoint[1],
				Supports:  slices.Clone(claim.Supports),
				Media:     protocolMedia,
				Provider:  plugin.Meta.Name,
				PluginKey: plugin.Meta.Key,
			})
		}

		if submit, query, found := selectNativeRoutes(plugin.Meta.Routes, declared, media); found {
			add(publicModelProtocol{
				Protocol:  "native",
				Path:      submit.Path,
				QueryPath: query.Path,
				Media:     media,
				Native:    true,
				Provider:  plugin.Meta.Name,
				PluginKey: plugin.Meta.Key,
			})
		}
		if result.PluginKey == "" && len(result.Protocols) > 0 {
			result.PluginKey = plugin.Meta.Key
		}
	}

	rank := func(protocol string) int {
		switch protocol {
		case "native":
			return 0
		case "openai_video":
			return 1
		case "openai_responses":
			return 2
		case "openai_image":
			return 3
		default:
			return 4
		}
	}
	sort.SliceStable(result.Protocols, func(left, right int) bool {
		leftRank, rightRank := rank(result.Protocols[left].Protocol), rank(result.Protocols[right].Protocol)
		if leftRank != rightRank {
			return leftRank < rightRank
		}
		return result.Protocols[left].Path < result.Protocols[right].Path
	})
	result.TaskModel = len(result.Protocols) > 0
	return result
}

func GetPublicModelProtocols(c *gin.Context) {
	modelName := strings.TrimSpace(c.Query("model"))
	if !validRouteModelName(modelName) {
		common.ApiErrorMsg(c, "invalid model name")
		return
	}
	common.ApiSuccess(c, buildPublicModelProtocols(jsplugin.DefaultRegistry.Generation(), modelName))
}
