import { prisma } from "@/lib/db";
import { countChineseWords, errorResponse, jsonResponse, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const data = await safeJson<Record<string, unknown>>(request);
    const createVersion = Boolean(data.createVersion);
    delete data.createVersion;
    const content = typeof data.content === "string" ? data.content : undefined;
    const allowed = new Set(["title", "summary", "detailedOutline", "content", "status"]);
    const updateData = Object.fromEntries(Object.entries(data).filter(([key]) => allowed.has(key)));
    const chapter = await prisma.chapter.update({
      where: { id },
      data: {
        ...updateData,
        ...(content !== undefined ? { wordCount: countChineseWords(content) } : {}),
      },
    });

    if (content !== undefined && createVersion) {
      const latest = await prisma.chapterVersion.findFirst({
        where: { chapterId: chapter.id },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      await prisma.chapterVersion.create({
        data: {
          projectId: chapter.projectId,
          chapterId: chapter.id,
          type: "rewrite",
          content,
          changeNote: "手动保存版本",
          version: (latest?.version ?? 0) + 1,
        },
      });
    }

    return jsonResponse({ chapter });
  } catch (error) {
    return errorResponse(error);
  }
}
