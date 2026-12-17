package errornorm

import (
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/gin-gonic/gin"
)

var messages = map[string]map[string]string{
	CodeContentPolicy: {
		"en":    "The task was rejected because its content does not meet the safety policy.",
		"zh-CN": "任务因内容不符合安全规范被拒绝。",
		"zh-TW": "任務因內容不符合安全規範被拒絕。",
		"fr":    "La tâche a été refusée car son contenu ne respecte pas la politique de sécurité.",
		"ja":    "タスクはコンテンツが安全ポリシーに違反しているため拒否されました。",
		"ru":    "Задача отклонена, так как её содержимое не соответствует правилам безопасности.",
		"vi":    "Tác vụ bị từ chối vì nội dung không đáp ứng chính sách an toàn.",
	},
	CodeInvalidInput: {
		"en":    "The task request contains invalid or unsupported parameters.",
		"zh-CN": "任务请求包含无效或不支持的参数。",
		"zh-TW": "任務請求包含無效或不支援的參數。",
		"fr":    "La demande de tâche contient des paramètres invalides ou non pris en charge.",
		"ja":    "タスクリクエストに無効または未対応のパラメータが含まれています。",
		"ru":    "Запрос задачи содержит недопустимые или неподдерживаемые параметры.",
		"vi":    "Yêu cầu tác vụ chứa tham số không hợp lệ hoặc không được hỗ trợ.",
	},
	CodeInsufficientQuota: {
		"en":    "The upstream channel has insufficient quota or credits. Please try again later.",
		"zh-CN": "上游渠道额度或积分不足，请稍后重试。",
		"zh-TW": "上游渠道額度或積分不足，請稍後重試。",
		"fr":    "Le canal amont n'a pas de quota ou de crédits suffisants. Veuillez réessayer plus tard.",
		"ja":    "上流チャネルの残高またはクレジットが不足しています。後でもう一度お試しください。",
		"ru":    "На вышестоящем канале недостаточно квоты или средств. Повторите попытку позже.",
		"vi":    "Kênh thượng nguồn không đủ hạn mức hoặc tín dụng. Vui lòng thử lại sau.",
	},
	CodeRateLimited: {
		"en":    "The upstream service is rate limited. Please try again later.",
		"zh-CN": "上游服务触发限流，请稍后重试。",
		"zh-TW": "上游服務觸發限流，請稍後重試。",
		"fr":    "Le service amont limite le débit des requêtes. Veuillez réessayer plus tard.",
		"ja":    "上流サービスのレート制限に達しました。後でもう一度お試しください。",
		"ru":    "Превышен лимит запросов вышестоящего сервиса. Повторите попытку позже.",
		"vi":    "Dịch vụ thượng nguồn đang bị giới hạn tần suất. Vui lòng thử lại sau.",
	},
	CodeAuth: {
		"en":    "The upstream channel authentication failed. Please contact the administrator.",
		"zh-CN": "上游渠道鉴权失败，请联系管理员。",
		"zh-TW": "上游渠道驗證失敗，請聯絡管理員。",
		"fr":    "L'authentification du canal amont a échoué. Veuillez contacter l'administrateur.",
		"ja":    "上流チャネルの認証に失敗しました。管理者にお問い合わせください。",
		"ru":    "Ошибка аутентификации вышестоящего канала. Обратитесь к администратору.",
		"vi":    "Xác thực kênh thượng nguồn thất bại. Vui lòng liên hệ quản trị viên.",
	},
	CodeProviderUnavailable: {
		"en":    "The upstream service is temporarily unavailable. Please try again later.",
		"zh-CN": "上游服务暂时不可用，请稍后重试。",
		"zh-TW": "上游服務暫時無法使用，請稍後重試。",
		"fr":    "Le service amont est temporairement indisponible. Veuillez réessayer plus tard.",
		"ja":    "上流サービスは一時的に利用できません。後でもう一度お試しください。",
		"ru":    "Вышестоящий сервис временно недоступен. Повторите попытку позже.",
		"vi":    "Dịch vụ thượng nguồn tạm thời không khả dụng. Vui lòng thử lại sau.",
	},
	CodeTimeout: {
		"en":    "The task timed out while waiting for the upstream service.",
		"zh-CN": "任务等待上游服务超时。",
		"zh-TW": "任務等待上游服務逾時。",
		"fr":    "La tâche a expiré en attendant le service amont.",
		"ja":    "上流サービスを待機中にタスクがタイムアウトしました。",
		"ru":    "Превышено время ожидания ответа вышестоящего сервиса.",
		"vi":    "Tác vụ đã quá thời gian chờ dịch vụ thượng nguồn.",
	},
	CodePollFailed: {
		"en":    "Failed to query the upstream task status",
		"zh-CN": "查询上游任务状态失败。",
		"zh-TW": "查詢上游任務狀態失敗。",
		"fr":    "Échec de la vérification du statut de la tâche amont.",
		"ja":    "上流タスクの状態確認に失敗しました。",
		"ru":    "Не удалось получить статус вышестоящей задачи.",
		"vi":    "Không thể truy vấn trạng thái tác vụ thượng nguồn.",
	},
	CodeNotFound: {
		"en":    "Upstream task not found",
		"zh-CN": "未找到上游任务。",
		"zh-TW": "找不到上游任務。",
		"fr":    "Tâche amont introuvable.",
		"ja":    "上流タスクが見つかりません。",
		"ru":    "Вышестоящая задача не найдена.",
		"vi":    "Không tìm thấy tác vụ thượng nguồn.",
	},
	CodeCancelled: {
		"en":    "The task was cancelled.",
		"zh-CN": "任务已取消。",
		"zh-TW": "任務已取消。",
		"fr":    "La tâche a été annulée.",
		"ja":    "タスクはキャンセルされました。",
		"ru":    "Задача была отменена.",
		"vi":    "Tác vụ đã bị hủy.",
	},
	CodeUnknown: {
		"en":    "The task failed. Please contact the administrator with the request ID if the problem persists.",
		"zh-CN": "任务执行失败，如问题持续请联系管理员并提供请求 ID。",
		"zh-TW": "任務執行失敗，如問題持續請聯絡管理員並提供請求 ID。",
		"fr":    "La tâche a échoué. Si le problème persiste, contactez l'administrateur avec l'ID de requête.",
		"ja":    "タスクに失敗しました。問題が続く場合はリクエスト ID を添えて管理者にお問い合わせください。",
		"ru":    "Задача завершилась с ошибкой. Если проблема повторяется, обратитесь к администратору с ID запроса.",
		"vi":    "Tác vụ thất bại. Nếu sự cố vẫn tiếp diễn, hãy liên hệ quản trị viên kèm mã yêu cầu.",
	},
}

func NormalizeLanguage(lang string) string {
	lang = strings.TrimSpace(lang)
	switch strings.ToLower(lang) {
	case "zh-cn", "zh_cn", "zh-hans", "zh":
		return "zh-CN"
	case "zh-tw", "zh_tw", "zh-hant":
		return "zh-TW"
	case "fr", "fr-fr":
		return "fr"
	case "ja", "ja-jp":
		return "ja"
	case "ru", "ru-ru":
		return "ru"
	case "vi", "vi-vn":
		return "vi"
	default:
		return "en"
	}
}

func LocalizedMessage(code, lang string) string {
	if _, ok := Definitions[code]; !ok {
		code = CodeUnknown
	}
	lang = NormalizeLanguage(lang)
	if table, ok := messages[code]; ok {
		if text := table[lang]; text != "" {
			return text
		}
		if text := table["en"]; text != "" {
			return text
		}
	}
	return "The task failed."
}

func RequestLanguage(c *gin.Context) string {
	if c == nil {
		return "en"
	}
	if userSetting, ok := common.GetContextKeyType[dto.UserSetting](c, constant.ContextKeyUserSetting); ok && userSetting.Language != "" {
		return NormalizeLanguage(userSetting.Language)
	}
	if lang := c.GetString(string(constant.ContextKeyLanguage)); lang != "" {
		return NormalizeLanguage(lang)
	}
	if header := strings.TrimSpace(c.GetHeader("Accept-Language")); header != "" {
		parts := strings.SplitSeq(header, ",")
		for part := range parts {
			tag := strings.TrimSpace(strings.SplitN(part, ";", 2)[0])
			if tag != "" {
				return NormalizeLanguage(tag)
			}
		}
	}
	return "en"
}
