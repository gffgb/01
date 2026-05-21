import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const projectId = url.searchParams.get("projectId") ?? undefined;
    const logs = await prisma.aIRequestLog.findMany({
      where: projectId ? { projectId } : undefined,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { config: { select: { name: true, model: true } } },
    });
    return jsonResponse({ logs });
  } catch (error) {
    return errorResponse(error);
  }
}
