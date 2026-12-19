package customhttp

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"strings"

	"github.com/QuantumNous/new-api/common"
	customstore "github.com/QuantumNous/new-api/custom/store"
	"github.com/QuantumNous/new-api/model"
	"github.com/gin-gonic/gin"
)

const modelDocSettingPrefix = "custom.model_doc."

type modelDocExample struct {
	Title    string `json:"title"`
	Language string `json:"language"`
	Code     string `json:"code"`
}

type modelDocFAQ struct {
	Question string `json:"question"`
	Answer   string `json:"answer"`
}

type modelDocPayload struct {
	ModelName      string            `json:"model_name"`
	Content        string            `json:"content"`
	Examples       []modelDocExample `json:"examples"`
	SeoTitle       string            `json:"seo_title"`
	SeoDescription string            `json:"seo_description"`
	SeoKeywords    string            `json:"seo_keywords"`
	GeoSummary     string            `json:"geo_summary"`
	FAQ            []modelDocFAQ     `json:"faq"`
	UpdatedAt      int64             `json:"updated_at,omitempty"`
}

func modelDocSettingKey(modelName string) string {
	sum := sha256.Sum256([]byte(modelName))
	return modelDocSettingPrefix + fmt.Sprintf("%x", sum[:])
}

func normalizeModelDoc(input modelDocPayload) (modelDocPayload, error) {
	doc := modelDocPayload{
		ModelName:      strings.TrimSpace(input.ModelName),
		Content:        strings.TrimSpace(input.Content),
		SeoTitle:       strings.TrimSpace(input.SeoTitle),
		SeoDescription: strings.TrimSpace(input.SeoDescription),
		SeoKeywords:    strings.TrimSpace(input.SeoKeywords),
		GeoSummary:     strings.TrimSpace(input.GeoSummary),
		Examples:       make([]modelDocExample, 0, len(input.Examples)),
		FAQ:            make([]modelDocFAQ, 0, len(input.FAQ)),
	}
	if !validRouteModelName(doc.ModelName) {
		return modelDocPayload{}, errors.New("invalid model name")
	}
	if len(doc.Content) > 200000 {
		return modelDocPayload{}, errors.New("documentation is too long")
	}
	if len(doc.SeoTitle) > 255 || len(doc.SeoDescription) > 2000 || len(doc.SeoKeywords) > 1000 {
		return modelDocPayload{}, errors.New("SEO fields are too long")
	}
	if len(doc.GeoSummary) > 10000 {
		return modelDocPayload{}, errors.New("GEO summary is too long")
	}
	if len(input.Examples) > 50 {
		return modelDocPayload{}, errors.New("too many usage examples")
	}
	for _, example := range input.Examples {
		item := modelDocExample{
			Title:    strings.TrimSpace(example.Title),
			Language: strings.TrimSpace(example.Language),
			Code:     strings.TrimSpace(example.Code),
		}
		if item.Title == "" && item.Language == "" && item.Code == "" {
			continue
		}
		if len(item.Title) > 255 || len(item.Language) > 64 || len(item.Code) > 50000 {
			return modelDocPayload{}, errors.New("usage example is too long")
		}
		doc.Examples = append(doc.Examples, item)
	}
	if len(input.FAQ) > 100 {
		return modelDocPayload{}, errors.New("too many FAQ items")
	}
	for _, item := range input.FAQ {
		question := strings.TrimSpace(item.Question)
		answer := strings.TrimSpace(item.Answer)
		if question == "" && answer == "" {
			continue
		}
		if len(question) > 1000 || len(answer) > 10000 {
			return modelDocPayload{}, errors.New("FAQ item is too long")
		}
		doc.FAQ = append(doc.FAQ, modelDocFAQ{Question: question, Answer: answer})
	}
	return doc, nil
}

func loadModelDocs() (map[string]modelDocPayload, error) {
	docs := map[string]modelDocPayload{}
	if model.DB == nil {
		return docs, nil
	}
	var rows []customstore.CustomSetting
	if err := model.DB.Find(&rows).Error; err != nil {
		return nil, err
	}
	for _, row := range rows {
		if !strings.HasPrefix(row.Key, modelDocSettingPrefix) {
			continue
		}
		var doc modelDocPayload
		if err := common.UnmarshalJsonStr(row.Value, &doc); err != nil {
			continue
		}
		if strings.TrimSpace(doc.ModelName) == "" {
			continue
		}
		docs[doc.ModelName] = doc
	}
	return docs, nil
}

func saveModelDoc(doc modelDocPayload) (modelDocPayload, error) {
	if model.DB == nil {
		return modelDocPayload{}, errors.New("database unavailable")
	}
	now := common.GetTimestamp()
	doc.UpdatedAt = now
	encoded, err := common.Marshal(doc)
	if err != nil {
		return modelDocPayload{}, err
	}
	row := customstore.CustomSetting{
		Key:       modelDocSettingKey(doc.ModelName),
		Value:     string(encoded),
		UpdatedAt: now,
	}
	if err := model.DB.Save(&row).Error; err != nil {
		return modelDocPayload{}, err
	}
	return doc, nil
}

func GetModelDoc(c *gin.Context) {
	modelName := strings.TrimSpace(c.Query("model"))
	if !validRouteModelName(modelName) {
		common.ApiErrorMsg(c, "invalid model name")
		return
	}
	docs, err := loadModelDocs()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if doc, ok := docs[modelName]; ok {
		common.ApiSuccess(c, doc)
		return
	}
	common.ApiSuccess(c, modelDocPayload{
		ModelName: modelName,
		Examples:  []modelDocExample{},
		FAQ:       []modelDocFAQ{},
	})
}

func SaveModelDoc(c *gin.Context) {
	var input modelDocPayload
	if err := c.ShouldBindJSON(&input); err != nil {
		common.ApiErrorMsg(c, "invalid model documentation payload")
		return
	}
	doc, err := normalizeModelDoc(input)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	saved, err := saveModelDoc(doc)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, saved)
}

func GetPublicModelDocs(c *gin.Context) {
	docs, err := loadModelDocs()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"items": docs})
}
