import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";
import { chooseReplacementConfig, enforceConfigFlags, normalizeConfigInput, publicAIConfig, type AIProviderConfigInput } from "@/lib/ai/configs";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const existing = await prisma.aIProviderConfig.findUniqueOrThrow({ where: { id } });
    const input = await safeJson<AIProviderConfigInput>(request);
    const data = normalizeConfigInput(input, existing);
    const config = await prisma.aIProviderConfig.update({ where: { id }, data });
    await enforceConfigFlags(config.id, data);
    const fresh = await prisma.aIProviderConfig.findUniqueOrThrow({ where: { id } });
    return jsonResponse({ config: publicAIConfig(fresh) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const existing = await prisma.aIProviderConfig.findUniqueOrThrow({ where: { id } });
    await prisma.aIProviderConfig.delete({ where: { id } });
    if (existing.isActive) {
      await chooseReplacementConfig();
    }
    if (existing.isDefault) {
      const defaultConfig = await prisma.aIProviderConfig.findFirst({ orderBy: { updatedAt: "desc" } });
      if (defaultConfig) {
        await prisma.aIProviderConfig.update({ where: { id: defaultConfig.id }, data: { isDefault: true } });
      }
    }
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
