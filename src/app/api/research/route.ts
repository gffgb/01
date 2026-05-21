import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";
import { researchTopic } from "@/lib/ai/workflows";

export async function POST(request: Request) {
  try {
    const data = await safeJson<{ projectId: string; query: string }>(request);
    const project = await prisma.project.findUniqueOrThrow({ where: { id: data.projectId } });
    return jsonResponse({ result: await researchTopic(project, data.query) });
  } catch (error) {
    return errorResponse(error);
  }
}
