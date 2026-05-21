import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const data = await safeJson<Record<string, string | number>>(request);
    const item = await prisma.foreshadowing.create({
      data: {
        projectId: id,
        title: String(data.title ?? "未命名伏笔"),
        description: String(data.description ?? ""),
        plantedChapter: data.plantedChapter ? Number(data.plantedChapter) : null,
        revealChapter: data.revealChapter ? Number(data.revealChapter) : null,
        payoff: String(data.payoff ?? ""),
      },
    });
    return jsonResponse({ item }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
