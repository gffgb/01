import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const data = await safeJson<Record<string, string | boolean>>(request);
    const character = await prisma.character.create({
      data: {
        projectId: id,
        name: String(data.name ?? "未命名人物"),
        role: String(data.role ?? ""),
        appearance: String(data.appearance ?? ""),
        personality: String(data.personality ?? ""),
        motivation: String(data.motivation ?? ""),
        ability: String(data.ability ?? ""),
        weakness: String(data.weakness ?? ""),
        relationship: String(data.relationship ?? ""),
        arc: String(data.arc ?? ""),
        notes: String(data.notes ?? ""),
        isLocked: Boolean(data.isLocked ?? false),
      },
    });
    return jsonResponse({ character }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
