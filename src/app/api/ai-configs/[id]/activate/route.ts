import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse } from "@/lib/utils";
import { publicAIConfig } from "@/lib/ai/configs";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    await prisma.aIProviderConfig.findUniqueOrThrow({ where: { id } });
    await prisma.aIProviderConfig.updateMany({ data: { isActive: false } });
    const config = await prisma.aIProviderConfig.update({ where: { id }, data: { isActive: true } });
    return jsonResponse({ config: publicAIConfig(config) });
  } catch (error) {
    return errorResponse(error);
  }
}
