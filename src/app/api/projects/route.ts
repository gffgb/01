import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";
import type { ProjectFormInput } from "@/types";

export async function GET() {
  try {
    const projects = await prisma.project.findMany({
      orderBy: { updatedAt: "desc" },
      include: { chapters: true, outlines: true },
    });
    return jsonResponse({ projects });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await safeJson<ProjectFormInput>(request);
    if (!input.title?.trim()) {
      return errorResponse(new Error("小说标题不能为空"), 400);
    }
    const project = await prisma.project.create({
      data: {
        title: input.title,
        projectType: input.projectType ?? "novel",
        genre: input.genre,
        premise: input.premise,
        targetAudience: input.targetAudience,
        protagonist: input.protagonist,
        antagonist: input.antagonist,
        worldSetting: input.worldSetting,
        coreConflict: input.coreConflict,
        tone: input.tone,
        styleGuide: input.styleGuide,
        volumeCount: Number(input.volumeCount) || 1,
        chapterCount: Number(input.chapterCount) || 20,
        wordsPerChapter: Number(input.wordsPerChapter) || 2000,
        dailyWordTarget: Number(input.dailyWordTarget) || 3000,
      },
    });
    return jsonResponse({ project }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
