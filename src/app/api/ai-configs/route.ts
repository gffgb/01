import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";
import { enforceConfigFlags, normalizeConfigInput, publicAIConfig, type AIProviderConfigInput } from "@/lib/ai/configs";

export async function GET() {
  try {
    const configs = await prisma.aIProviderConfig.findMany({ orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }] });
    const logs = await prisma.aIRequestLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return jsonResponse({ configs: configs.map(publicAIConfig), recentLogs: logs });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await safeJson<AIProviderConfigInput>(request);
    const existingCount = await prisma.aIProviderConfig.count();
    const data = normalizeConfigInput({
      ...input,
      isActive: input.isActive ?? existingCount === 0,
      isDefault: input.isDefault ?? existingCount === 0,
    });
    const config = await prisma.aIProviderConfig.create({ data });
    await enforceConfigFlags(config.id, data);
    const fresh = await prisma.aIProviderConfig.findUniqueOrThrow({ where: { id: config.id } });
    return jsonResponse({ config: publicAIConfig(fresh) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
