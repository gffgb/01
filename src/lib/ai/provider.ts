import type { AIProviderConfig } from "@prisma/client";
import { prisma } from "@/lib/db";

export type LLMMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type CallLLMInput = {
  taskType: string;
  projectId?: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json";
  enableWebSearch?: boolean;
  promptCacheKey?: string;
};

export type CallLLMResult = {
  content: string;
  log: {
    id: string;
    inputTokens: number;
    outputTokens: number;
    cachedTokens: number;
    totalTokens: number;
    latencyMs: number;
  };
};

type CompletionPayload = {
  model: string;
  messages: LLMMessage[];
  temperature: number;
  max_tokens: number;
  response_format?: { type: "json_object" };
  prompt_cache_key?: string;
  web_search_options?: Record<string, never>;
};

export async function getActiveAIConfig() {
  const active = await prisma.aIProviderConfig.findFirst({
    where: { isActive: true },
    orderBy: { updatedAt: "desc" },
  });

  if (active) {
    return active;
  }

  const fallback = await prisma.aIProviderConfig.findFirst({
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });

  if (!fallback) {
    throw new Error("请先配置 AI API");
  }

  await prisma.aIProviderConfig.updateMany({ data: { isActive: false } });
  return prisma.aIProviderConfig.update({
    where: { id: fallback.id },
    data: { isActive: true },
  });
}

export function createAIClient(config: AIProviderConfig) {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();

  return {
    async chat(messages: LLMMessage[], options: Omit<CallLLMInput, "systemPrompt" | "userPrompt" | "taskType">) {
      if (!apiKey) {
        throw new Error("API Key 为空，请先配置 AI API");
      }
      if (!model) {
        throw new Error("模型名为空，请在 AI 设置中填写 Model");
      }

      const payload: CompletionPayload = {
        model,
        messages,
        temperature: options.temperature ?? config.temperature,
        max_tokens: options.maxTokens ?? config.maxTokens,
      };

      if (options.responseFormat === "json") {
        payload.response_format = { type: "json_object" };
      }
      if (config.enablePromptCache && options.promptCacheKey) {
        payload.prompt_cache_key = options.promptCacheKey.trim();
      }
      if (config.enableWebSearch || options.enableWebSearch) {
        payload.web_search_options = {};
      }

      let response: Response;
      try {
        response = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(payload),
        });
      } catch (error) {
        throw new Error(`网络错误：${error instanceof Error ? error.message : "无法连接到 AI 服务"}`);
      }

      const text = await response.text();
      let data: Record<string, unknown>;
      try {
        data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      } catch {
        throw new Error(`响应格式错误：AI 服务返回了非 JSON 内容：${text.slice(0, 300)}`);
      }

      if (!response.ok) {
        throw normalizeAIError(response.status, data);
      }

      const choices = Array.isArray(data.choices) ? data.choices : [];
      const first = choices[0] as { message?: { content?: string } } | undefined;
      const content = first?.message?.content;
      if (!content) {
        throw new Error("响应格式错误：AI 返回内容为空");
      }

      return {
        content,
        usage: normalizeUsage(data.usage),
      };
    },
  };
}

export async function callLLM(input: CallLLMInput): Promise<CallLLMResult> {
  const startedAt = Date.now();
  let config: AIProviderConfig | null = null;

  try {
    config = await getActiveAIConfig();
    const client = createAIClient(config);
    const result = await client.chat(
      [
        { role: "system", content: input.systemPrompt },
        { role: "user", content: input.userPrompt },
      ],
      {
        projectId: input.projectId,
        temperature: input.temperature,
        maxTokens: input.maxTokens,
        responseFormat: input.responseFormat,
        enableWebSearch: input.enableWebSearch,
        promptCacheKey: input.promptCacheKey,
      },
    );
    const latencyMs = Date.now() - startedAt;
    const log = await prisma.aIRequestLog.create({
      data: {
        projectId: input.projectId,
        configId: config.id,
        taskType: input.taskType,
        model: config.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        cachedTokens: result.usage.cachedTokens,
        totalTokens: result.usage.totalTokens,
        latencyMs,
        success: true,
      },
    });

    return {
      content: result.content,
      log: {
        id: log.id,
        inputTokens: log.inputTokens,
        outputTokens: log.outputTokens,
        cachedTokens: log.cachedTokens,
        totalTokens: log.totalTokens,
        latencyMs: log.latencyMs,
      },
    };
  } catch (error) {
    const latencyMs = Date.now() - startedAt;
    const message = error instanceof Error ? error.message : "AI 调用失败";
    await prisma.aIRequestLog.create({
      data: {
        projectId: input.projectId,
        configId: config?.id,
        taskType: input.taskType,
        model: config?.model ?? "",
        latencyMs,
        success: false,
        errorMessage: message,
      },
    }).catch(() => undefined);
    throw new Error(message);
  }
}

export async function testAIConfig(config: AIProviderConfig) {
  const startedAt = Date.now();
  try {
    const client = createAIClient(config);
    const result = await client.chat(
      [
        { role: "system", content: "你是连接测试助手。请用最短中文回答。" },
        { role: "user", content: "只回复：连接成功" },
      ],
      { maxTokens: 32, temperature: 0 },
    );
    const latencyMs = Date.now() - startedAt;
    const log = await prisma.aIRequestLog.create({
      data: {
        configId: config.id,
        taskType: "testConnection",
        model: config.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        cachedTokens: result.usage.cachedTokens,
        totalTokens: result.usage.totalTokens,
        latencyMs,
        success: true,
      },
    });
    return { content: result.content, log };
  } catch (error) {
    const message = error instanceof Error ? error.message : "测试连接失败";
    await prisma.aIRequestLog.create({
      data: {
        configId: config.id,
        taskType: "testConnection",
        model: config.model,
        latencyMs: Date.now() - startedAt,
        success: false,
        errorMessage: message,
      },
    }).catch(() => undefined);
    throw new Error(message);
  }
}

function normalizeBaseUrl(baseUrl: string) {
  const trimmed = baseUrl.trim() || "https://api.openai.com/v1";
  const withoutSlash = trimmed.replace(/\/$/, "");
  return withoutSlash.endsWith("/v1") ? withoutSlash : `${withoutSlash}/v1`;
}

function normalizeUsage(usage: unknown) {
  const record = (usage ?? {}) as Record<string, unknown>;
  const details = (record.prompt_tokens_details ?? record.input_tokens_details ?? {}) as Record<string, unknown>;
  const inputTokens = numberFrom(record.prompt_tokens) || numberFrom(record.input_tokens);
  const outputTokens = numberFrom(record.completion_tokens) || numberFrom(record.output_tokens);
  const cachedTokens =
    numberFrom(details.cached_tokens) ||
    numberFrom(details.prompt_cache_hit_tokens) ||
    numberFrom(record.prompt_cache_hit_tokens) ||
    numberFrom(record.cached_tokens);
  const totalTokens = numberFrom(record.total_tokens) || inputTokens + outputTokens;
  return { inputTokens, outputTokens, cachedTokens, totalTokens };
}

function numberFrom(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function normalizeAIError(status: number, data: Record<string, unknown>) {
  const error = (data.error ?? data) as Record<string, unknown>;
  const rawMessage = String(error.message ?? JSON.stringify(data));
  const lower = rawMessage.toLowerCase();

  if (status === 401 || lower.includes("api key") || lower.includes("unauthorized")) {
    return new Error(`API Key 错误：${rawMessage}`);
  }
  if (status === 404 || lower.includes("model") || lower.includes("not found")) {
    return new Error(`模型不存在或不可用：${rawMessage}`);
  }
  if (status === 402 || lower.includes("quota") || lower.includes("balance") || lower.includes("insufficient")) {
    return new Error(`余额不足或额度受限：${rawMessage}`);
  }
  if (status === 429) {
    return new Error(`请求过于频繁或额度受限：${rawMessage}`);
  }
  if (status >= 500) {
    return new Error(`AI 服务异常：${rawMessage}`);
  }
  return new Error(`AI 调用失败：${status} ${rawMessage}`);
}
