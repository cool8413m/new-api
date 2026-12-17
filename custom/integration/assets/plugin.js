export const meta = {
  apiVersion: 1,
  key: "partner-starter",
  name: { en: "Partner starter", zh: "合作方模板" },
  description: {
    en: "Starter template for a per-task video provider",
    zh: "按任务轮询的视频供应商插件模板",
  },
  version: "0.1.0",
  author: { name: "Your Company", url: "https://example.com" },
  models: ["partner-video-1"],
  fetchMode: "per_task",
  auth: "api_key",
  usageSchema: {
    seconds: {
      type: "number",
      unit: "second",
      description: { en: "Video generation unit price", zh: "视频生成单价" },
    },
  },
};

function requestBody(ctx) {
  const req = ctx.requestBody || {};
  const prompt = String(req.prompt || "").trim();
  if (!prompt) throw new Error("prompt is required");
  let seconds = Number(req.seconds !== undefined ? req.seconds : req.duration !== undefined ? req.duration : 5);
  if (!Number.isFinite(seconds) || seconds <= 0) seconds = 5;
  seconds = Math.min(seconds, 3600);
  return { model: ctx.upstreamModel || ctx.model, prompt: prompt, seconds: seconds };
}

export function buildSubmitRequest(ctx) {
  return {
    url: ctx.baseUrl + "/v1/jobs",
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: "Bearer " + ctx.apiKey,
    },
    body: requestBody(ctx),
  };
}

export function parseSubmitResponse(ctx, response) {
  const body = response && response.body && typeof response.body === "object" ? response.body : {};
  const taskId = String(body.id || body.task_id || "").trim();
  if (!taskId) throw new Error("upstream response did not include a job id");
  return { taskId: taskId, taskData: body };
}

export function extractUsage(ctx) {
  const body = requestBody(ctx);
  return { seconds: body.seconds };
}

export function buildQueryRequest(ctx) {
  return {
    url: ctx.baseUrl + "/v1/jobs/" + encodeURIComponent(ctx.taskId),
    method: "GET",
    headers: { Accept: "application/json", Authorization: "Bearer " + ctx.apiKey },
  };
}

export function parseTaskResult(ctx, body) {
  const data = body && typeof body === "object" ? body : {};
  const status = String(data.status || "").toLowerCase();
  if (status === "queued" || status === "pending") return { status: "QUEUED" };
  if (status === "running" || status === "processing") return { status: "IN_PROGRESS" };
  if (status === "completed" || status === "succeeded") {
    const result = { status: "SUCCESS" };
    const url = String(data.video_url || data.url || "").trim();
    if (url) result.url = url;
    return result;
  }
  if (status === "failed" || status === "cancelled") {
    return { status: "FAILURE", reason: String(data.error || "task failed") };
  }
  return { status: "UNKNOWN", reason: "unrecognized status: " + status };
}

export function extractUsageOnComplete(task, result, body) {
  const data = body && typeof body === "object" ? body : {};
  const seconds = Number(data.seconds);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return { seconds: Math.min(seconds, 3600) };
}
