import type { AIProviderConfig } from "@prisma/client";
import { prisma } from "@/lib/db";

export type AIProviderConfigInput = {
  name?: string;
  providerType?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  enableWebSearch?: boolean;
  enablePromptCache?: boolean;
  promptCacheKey?: string;
  isDefault?: boolean;
  isActive?: boolean;
};

export function publicAIConfig(config: AIProviderConfig) {
  const safe = {
    id: config.id,
    name: config.name,
    providerType: config.providerType,
    baseUrl: config.baseUrl,
    model: config.model,
    temperature: config.temperature,
    maxTokens: config.maxTokens,
    enableWebSearch: config.enableWebSearch,
    enablePromptCache: config.enablePromptCache,
    promptCacheKey: config.promptCacheKey,
    isDefault: config.isDefault,
    isActive: config.isActive,
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  };
  return {
    ...safe,
    hasApiKey: Boolean(config.apiKey),
  };
}

export function normalizeConfigInput(input: AIProviderConfigInput, existing?: AIProviderConfig | null) {
  const apiKey = input.apiKey?.trim();
  return {
    name: input.name?.trim() || existing?.name || "未命名配置",
    providerType: input.providerType?.trim() || existing?.providerType || "openai-compatible",
    baseUrl: input.baseUrl?.trim() || existing?.baseUrl || "https://api.openai.com/v1",
    apiKey: apiKey || existing?.apiKey || "",
    model: input.model?.trim() || existing?.model || "gpt-4o-mini",
    temperature: Number.isFinite(Number(input.temperature)) ? Number(input.temperature) : existing?.temperature ?? 0.7,
    maxTokens: Number.isFinite(Number(input.maxTokens)) ? Number(input.maxTokens) : existing?.maxTokens ?? 4096,
    enableWebSearch: input.enableWebSearch ?? existing?.enableWebSearch ?? false,
    enablePromptCache: input.enablePromptCache ?? existing?.enablePromptCache ?? false,
    promptCacheKey: input.promptCacheKey?.trim() ?? existing?.promptCacheKey ?? "",
    isDefault: input.isDefault ?? existing?.isDefault ?? false,
    isActive: input.isActive ?? existing?.isActive ?? false,
  };
}

export async function enforceConfigFlags(configId: string, flags: { isActive?: boolean; isDefault?: boolean }) {
  if (flags.isActive) {
    await prisma.aIProviderConfig.updateMany({
      where: { id: { not: configId } },
      data: { isActive: false },
    });
  }
  if (flags.isDefault) {
    await prisma.aIProviderConfig.updateMany({
      where: { id: { not: configId } },
      data: { isDefault: false },
    });
  }
}

export async function chooseReplacementConfig() {
  const replacement = await prisma.aIProviderConfig.findFirst({
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });
  if (!replacement) {
    return null;
  }
  await prisma.aIProviderConfig.updateMany({ data: { isActive: false } });
  return prisma.aIProviderConfig.update({
    where: { id: replacement.id },
    data: { isActive: true },
  });
}
