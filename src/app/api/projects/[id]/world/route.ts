import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const data = await safeJson<Record<string, string | boolean>>(request);
    const worldItem = await prisma.worldItem.create({
      data: {
        projectId: id,
        title: String(data.title ?? "未命名设定"),
        category: String(data.category ?? "通用"),
        content: String(data.content ?? ""),
        isLocked: Boolean(data.isLocked ?? false),
      },
    });
    return jsonResponse({ worldItem }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
