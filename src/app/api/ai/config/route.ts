import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";
import { prisma } from "@/lib/db";
import { normalizeConfigInput, publicAIConfig, type AIProviderConfigInput } from "@/lib/ai/configs";

export async function GET() {
  try {
    const config = await prisma.aIProviderConfig.findFirst({ where: { isActive: true }, orderBy: { updatedAt: "desc" } });
    return jsonResponse({ config: config ? publicAIConfig(config) : null });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await safeJson<AIProviderConfigInput>(request);
    const existing = await prisma.aIProviderConfig.findFirst({ where: { isActive: true }, orderBy: { updatedAt: "desc" } });
    const data = normalizeConfigInput({ ...input, isActive: true, isDefault: input.isDefault ?? existing?.isDefault ?? true }, existing);
    await prisma.aIProviderConfig.updateMany({ data: { isActive: false, ...(data.isDefault ? { isDefault: false } : {}) } });
    const config = existing
      ? await prisma.aIProviderConfig.update({ where: { id: existing.id }, data })
      : await prisma.aIProviderConfig.create({ data });
    return jsonResponse({ config: publicAIConfig(config) });
  } catch (error) {
    return errorResponse(error);
  }
}
