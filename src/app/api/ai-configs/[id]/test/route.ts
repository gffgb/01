import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse } from "@/lib/utils";
import { testAIConfig } from "@/lib/ai/provider";

type Params = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const config = await prisma.aIProviderConfig.findUniqueOrThrow({ where: { id } });
    const result = await testAIConfig(config);
    return jsonResponse({ result });
  } catch (error) {
    return errorResponse(error);
  }
}
