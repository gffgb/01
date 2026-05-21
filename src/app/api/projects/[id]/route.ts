import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const project = await prisma.project.findUniqueOrThrow({
      where: { id },
      include: {
        characters: { orderBy: { updatedAt: "desc" } },
        worldItems: { orderBy: { updatedAt: "desc" } },
        outlines: { orderBy: { createdAt: "desc" } },
        chapters: { orderBy: { index: "asc" }, include: { versions: { orderBy: { createdAt: "desc" }, take: 5 } } },
        researchNotes: { orderBy: { createdAt: "desc" } },
        foreshadowings: { orderBy: { updatedAt: "desc" } },
        summaries: { orderBy: { chapterEnd: "desc" } },
        writingChecks: { orderBy: { createdAt: "desc" }, take: 100 },
        aiRequestLogs: { orderBy: { createdAt: "desc" }, take: 30 },
      },
    });
    return jsonResponse({ project });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const data = await safeJson<Record<string, unknown>>(request);
    const allowed = new Set([
      "projectType",
      "title",
      "genre",
      "premise",
      "targetAudience",
      "protagonist",
      "antagonist",
      "worldSetting",
      "coreConflict",
      "tone",
      "styleGuide",
      "volumeCount",
      "chapterCount",
      "wordsPerChapter",
      "dailyWordTarget",
      "lockedSettings",
      "thesisAbstract",
      "thesisDirectory",
      "thesisReferences",
      "thesisMethods",
      "thesisFindings",
    ]);
    const updateData = Object.fromEntries(Object.entries(data).filter(([key]) => allowed.has(key)));
    const project = await prisma.project.update({ where: { id }, data: updateData });
    return jsonResponse({ project });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    await prisma.project.delete({ where: { id } });
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
