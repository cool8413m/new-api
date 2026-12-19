package customhttp

import (
	"crypto/sha256"
	"errors"
	"fmt"
	"sort"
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

type modelDocTranslation struct {
	Content        string        `json:"content"`
	SeoTitle       string        `json:"seo_title"`
	SeoDescription string        `json:"seo_description"`
	SeoKeywords    string        `json:"seo_keywords"`
	GeoSummary     string        `json:"geo_summary"`
	FAQ            []modelDocFAQ `json:"faq"`
}

type modelDocPayload struct {
	ModelName      string                         `json:"model_name"`
	Locales        map[string]modelDocTranslation `json:"locales"`
	UpdatedAt      int64                          `json:"updated_at,omitempty"`
	Content        string                         `json:"content,omitempty"`
	Examples       []modelDocExample              `json:"examples,omitempty"`
	SeoTitle       string                         `json:"seo_title,omitempty"`
	SeoDescription string                         `json:"seo_description,omitempty"`
	SeoKeywords    string                         `json:"seo_keywords,omitempty"`
	GeoSummary     string                         `json:"geo_summary,omitempty"`
	FAQ            []modelDocFAQ                  `json:"faq,omitempty"`
}

var supportedModelDocLocales = map[string]struct{}{
	"en":    {},
	"zh-CN": {},
	"zh-TW": {},
	"fr":    {},
	"ja":    {},
	"ru":    {},
	"vi":    {},
}

func modelDocSettingKey(modelName string) string {
	sum := sha256.Sum256([]byte(modelName))
	return modelDocSettingPrefix + fmt.Sprintf("%x", sum[:])
}

func normalizeFAQ(items []modelDocFAQ) ([]modelDocFAQ, error) {
	if len(items) > 100 {
		return nil, errors.New("too many FAQ items")
	}
	out := make([]modelDocFAQ, 0, len(items))
	for _, item := range items {
		question := strings.TrimSpace(item.Question)
		answer := strings.TrimSpace(item.Answer)
		if question == "" && answer == "" {
			continue
		}
		if len(question) > 1000 || len(answer) > 10000 {
			return nil, errors.New("FAQ item is too long")
		}
		out = append(out, modelDocFAQ{Question: question, Answer: answer})
	}
	return out, nil
}

func normalizeModelDocTranslation(input modelDocTranslation) (modelDocTranslation, error) {
	translation := modelDocTranslation{
		Content:        strings.TrimSpace(input.Content),
		SeoTitle:       strings.TrimSpace(input.SeoTitle),
		SeoDescription: strings.TrimSpace(input.SeoDescription),
		SeoKeywords:    strings.TrimSpace(input.SeoKeywords),
		GeoSummary:     strings.TrimSpace(input.GeoSummary),
	}
	if len(translation.Content) > 200000 {
		return modelDocTranslation{}, errors.New("documentation is too long")
	}
	if len(translation.SeoTitle) > 255 || len(translation.SeoDescription) > 2000 || len(translation.SeoKeywords) > 1000 {
		return modelDocTranslation{}, errors.New("SEO fields are too long")
	}
	if len(translation.GeoSummary) > 10000 {
		return modelDocTranslation{}, errors.New("GEO summary is too long")
	}
	faq, err := normalizeFAQ(input.FAQ)
	if err != nil {
		return modelDocTranslation{}, err
	}
	translation.FAQ = faq
	return translation, nil
}

func normalizeStoredModelDoc(input modelDocPayload) modelDocPayload {
	doc := modelDocPayload{
		ModelName: strings.TrimSpace(input.ModelName),
		Locales:   map[string]modelDocTranslation{},
		UpdatedAt: input.UpdatedAt,
	}
	for locale, translation := range input.Locales {
		if _, ok := supportedModelDocLocales[locale]; !ok {
			continue
		}
		normalized, err := normalizeModelDocTranslation(translation)
		if err != nil {
			continue
		}
		if hasModelDocTranslation(normalized) {
			doc.Locales[locale] = normalized
		}
	}
	if len(doc.Locales) == 0 {
		legacy := modelDocTranslation{
			Content:        input.Content,
			SeoTitle:       input.SeoTitle,
			SeoDescription: input.SeoDescription,
			SeoKeywords:    input.SeoKeywords,
			GeoSummary:     input.GeoSummary,
			FAQ:            input.FAQ,
		}
		normalized, err := normalizeModelDocTranslation(legacy)
		if err == nil && hasModelDocTranslation(normalized) {
			doc.Locales["zh-CN"] = normalized
		}
	}
	return doc
}

func hasModelDocTranslation(translation modelDocTranslation) bool {
	return translation.Content != "" ||
		translation.SeoTitle != "" ||
		translation.SeoDescription != "" ||
		translation.SeoKeywords != "" ||
		translation.GeoSummary != "" ||
		len(translation.FAQ) > 0
}

func normalizeModelDoc(input modelDocPayload) (modelDocPayload, error) {
	modelName := strings.TrimSpace(input.ModelName)
	if !validRouteModelName(modelName) {
		return modelDocPayload{}, errors.New("invalid model name")
	}
	if len(input.Locales) == 0 && (input.Content != "" || input.SeoTitle != "" || input.SeoDescription != "" || input.SeoKeywords != "" || input.GeoSummary != "" || len(input.FAQ) > 0) {
		input.Locales = map[string]modelDocTranslation{
			"zh-CN": {
				Content:        input.Content,
				SeoTitle:       input.SeoTitle,
				SeoDescription: input.SeoDescription,
				SeoKeywords:    input.SeoKeywords,
				GeoSummary:     input.GeoSummary,
				FAQ:            input.FAQ,
			},
		}
	}
	locales := make([]string, 0, len(input.Locales))
	for locale := range input.Locales {
		if _, ok := supportedModelDocLocales[locale]; !ok {
			return modelDocPayload{}, errors.New("unsupported locale: " + locale)
		}
		locales = append(locales, locale)
	}
	sort.Strings(locales)
	doc := modelDocPayload{
		ModelName: modelName,
		Locales:   make(map[string]modelDocTranslation, len(locales)),
	}
	for _, locale := range locales {
		translation, err := normalizeModelDocTranslation(input.Locales[locale])
		if err != nil {
			return modelDocPayload{}, err
		}
		if hasModelDocTranslation(translation) {
			doc.Locales[locale] = translation
		}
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
		doc = normalizeStoredModelDoc(doc)
		if strings.TrimSpace(doc.ModelName) == "" || len(doc.Locales) == 0 {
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
	doc.Content = ""
	doc.Examples = nil
	doc.SeoTitle = ""
	doc.SeoDescription = ""
	doc.SeoKeywords = ""
	doc.GeoSummary = ""
	doc.FAQ = nil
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

func normalizeModelDocLocale(raw string) string {
	value := strings.TrimSpace(raw)
	for locale := range supportedModelDocLocales {
		if strings.EqualFold(locale, value) {
			return locale
		}
	}
	return "en"
}

func resolveModelDocLocale(doc modelDocPayload, locale string) modelDocTranslation {
	var order []string
	switch locale {
	case "en":
		order = []string{"zh-CN", "en"}
	case "zh-CN":
		order = []string{"en", "zh-CN"}
	default:
		order = []string{"en", "zh-CN", locale}
	}
	resolved := modelDocTranslation{FAQ: []modelDocFAQ{}}
	for _, key := range order {
		translation, ok := doc.Locales[key]
		if !ok {
			continue
		}
		if translation.Content != "" {
			resolved.Content = translation.Content
		}
		if translation.SeoTitle != "" {
			resolved.SeoTitle = translation.SeoTitle
		}
		if translation.SeoDescription != "" {
			resolved.SeoDescription = translation.SeoDescription
		}
		if translation.SeoKeywords != "" {
			resolved.SeoKeywords = translation.SeoKeywords
		}
		if translation.GeoSummary != "" {
			resolved.GeoSummary = translation.GeoSummary
		}
		if len(translation.FAQ) > 0 {
			resolved.FAQ = translation.FAQ
		}
	}
	return resolved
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
		Locales:   map[string]modelDocTranslation{},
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
	locale := normalizeModelDocLocale(c.Query("locale"))
	docs, err := loadModelDocs()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	items := make(map[string]modelDocTranslation, len(docs))
	for modelName, doc := range docs {
		resolved := resolveModelDocLocale(doc, locale)
		if !hasModelDocTranslation(resolved) {
			continue
		}
		items[modelName] = resolved
	}
	common.ApiSuccess(c, gin.H{"items": items, "locale": locale})
}
