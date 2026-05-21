import type { Chapter, Project } from "@prisma/client";
import { prisma } from "@/lib/db";
import { countChineseWords } from "@/lib/utils";
import { callLLM } from "./provider";
import { getProjectMemoryContext } from "./memory";
import {
  baseSystemPrompt,
  chapterDraftUserPrompt,
  chapterOutlinesUserPrompt,
  characterCardUserPrompt,
  checkUserPrompt,
  editUserPrompt,
  mainOutlineUserPrompt,
  summarizeUserPrompt,
  worldSettingUserPrompt,
  type WritingContext,
} from "./prompts";
import { webSearch } from "./webSearch";

async function loadContext(projectId: string, options?: { takeSummaries?: number; useResearch?: boolean }): Promise<WritingContext> {
  const takeSummaries = options?.takeSummaries ?? 3;
  const [project, characters, worldItems, researchNotes, foreshadowings, previousSummaries, memoryContext] = await Promise.all([
    prisma.project.findUniqueOrThrow({ where: { id: projectId } }),
    prisma.character.findMany({ where: { projectId }, orderBy: { updatedAt: "desc" }, take: 16 }),
    prisma.worldItem.findMany({ where: { projectId }, orderBy: { updatedAt: "desc" }, take: 16 }),
    prisma.researchNote.findMany({ where: { projectId }, orderBy: { createdAt: "desc" }, take: 12 }),
    prisma.foreshadowing.findMany({ where: { projectId }, orderBy: { updatedAt: "desc" }, take: 24 }),
    prisma.projectSummary.findMany({ where: { projectId }, orderBy: { chapterEnd: "desc" }, take: takeSummaries }),
    getProjectMemoryContext(projectId),
  ]);
  return { project, characters, worldItems, researchNotes, foreshadowings, previousSummaries, memoryContext, useResearch: options?.useResearch ?? true };
}

async function createActiveOutline(projectId: string, type: string, title: string, content: string) {
  const latest = await prisma.outline.findFirst({
    where: { projectId, type },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const nextVersion = (latest?.version ?? 0) + 1;
  await prisma.outline.updateMany({ where: { projectId, type }, data: { isActive: false } });
  return prisma.outline.create({
    data: { projectId, type, title, content, version: nextVersion, isActive: true },
  });
}

async function createChapterVersion(projectId: string, chapterId: string, type: string, content: string, changeNote: string) {
  const latest = await prisma.chapterVersion.findFirst({
    where: { chapterId },
    orderBy: { version: "desc" },
    select: { version: true },
  });
  return prisma.chapterVersion.create({
    data: {
      projectId,
      chapterId,
      type,
      content,
      changeNote,
      version: (latest?.version ?? 0) + 1,
    },
  });
}

export async function generateMainOutline(project: Project) {
  const context = await loadContext(project.id);
  const result = await callLLM({
    projectId: project.id,
    taskType: "generateMainOutline",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: mainOutlineUserPrompt(context),
    promptCacheKey: `project-${project.id}-outline-v1`,
  });
  return createActiveOutline(project.id, "main", project.projectType === "thesis" ? "论文总纲" : "总大纲", result.content);
}

export async function generateChapterOutlines(project: Project, mainOutline: string, count: number) {
  const context = await loadContext(project.id);
  const result = await callLLM({
    projectId: project.id,
    taskType: "generateChapterOutlines",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: chapterOutlinesUserPrompt(context, mainOutline, count),
    promptCacheKey: `project-${project.id}-outline-v1`,
  });
  const outline = await createActiveOutline(project.id, "chapter", `前 ${count} 章细纲`, result.content);

  const sections = splitNumberedSections(result.content).slice(0, count);
  for (let i = 0; i < count; i += 1) {
    const index = i + 1;
    const section = sections[i] ?? `第 ${index} 章\n${result.content}`;
    const title = extractTitle(section) ?? `第 ${index} 章`;
    await prisma.chapter.upsert({
      where: { projectId_index: { projectId: project.id, index } },
      create: { projectId: project.id, index, title, detailedOutline: section, summary: "", status: "outlined" },
      update: { title, detailedOutline: section, status: "outlined" },
    });
  }

  return outline;
}

export async function generateSingleChapterOutline(project: Project, chapter: Chapter) {
  const main = await prisma.outline.findFirst({ where: { projectId: project.id, type: "main", isActive: true }, orderBy: { version: "desc" } });
  const context = await loadContext(project.id);
  const result = await callLLM({
    projectId: project.id,
    taskType: "generateSingleChapterOutline",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: [
      chapterOutlinesUserPrompt(context, main?.content ?? project.premise, 1),
      `只生成第 ${chapter.index} 章/节：${chapter.title} 的细纲。`,
      `当前已有摘要：${chapter.summary || "无"}`,
    ].join("\n\n"),
    promptCacheKey: `project-${project.id}-outline-v1`,
  });
  const updated = await prisma.chapter.update({
    where: { id: chapter.id },
    data: { detailedOutline: result.content, status: "outlined" },
  });
  await createChapterVersion(project.id, chapter.id, "outline", result.content, "AI 生成本章细纲");
  return updated;
}

export async function generateChapterDraft(project: Project, chapter: Chapter, previousSummary = "", targetWords = project.wordsPerChapter, pov = "第三人称", style = project.styleGuide || "细腻", useResearch = true) {
  const context = await loadContext(project.id, { useResearch });
  if (previousSummary) {
    context.previousSummaries?.unshift({
      id: "manual",
      projectId: project.id,
      chapterStart: Math.max(1, chapter.index - 3),
      chapterEnd: chapter.index - 1,
      summary: previousSummary,
      characterStates: "",
      openThreads: "",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
  const result = await callLLM({
    projectId: project.id,
    taskType: "generateChapterDraft",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: chapterDraftUserPrompt(context, chapter, targetWords, pov, style),
    promptCacheKey: `project-${project.id}-writing-v1`,
  });
  const updated = await prisma.chapter.update({
    where: { id: chapter.id },
    data: { content: result.content, status: "drafted", wordCount: countChineseWords(result.content) },
  });
  await createChapterVersion(project.id, chapter.id, "draft", result.content, `AI 生成正文，目标 ${targetWords} 字`);
  return updated;
}

export async function applyChapterAIAction(project: Project, chapter: Chapter, mode: string, instruction = "", selectedText = "", useResearch = true) {
  const context = await loadContext(project.id, { useResearch });
  const result = await callLLM({
    projectId: project.id,
    taskType: normalizeTaskType(mode),
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: editUserPrompt(context, chapter, mode, selectedText, instruction),
    promptCacheKey: mode.includes("润色") ? `project-${project.id}-polish-v1` : `project-${project.id}-writing-v1`,
  });

  const shouldOverwrite =
    !selectedText &&
    (mode.includes("润色") || mode.includes("重写") || mode.includes("改写") || mode.includes("续写") || mode.includes("扩写") || mode.includes("缩写"));

  if (!shouldOverwrite) {
    await createChapterVersion(project.id, chapter.id, "rewrite", result.content, mode);
    return { content: result.content, chapter };
  }

  const content = mode.includes("续写") ? `${chapter.content}\n\n${result.content}` : stripExplanation(result.content);
  const updated = await prisma.chapter.update({
    where: { id: chapter.id },
    data: {
      content,
      status: mode.includes("润色") ? "polished" : "drafted",
      wordCount: countChineseWords(content),
    },
  });
  await createChapterVersion(project.id, chapter.id, mode.includes("润色") ? "polish" : "rewrite", content, mode);
  return { content, chapter: updated };
}

export async function updateChapterSummary(project: Project, chapter: Chapter) {
  const context = await loadContext(project.id, { useResearch: false });
  const result = await callLLM({
    projectId: project.id,
    taskType: "updateChapterSummary",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: [
      "请根据当前章节正文生成 200-400 字摘要，并列出人物/论点状态、未解决线索。",
      `章节标题：${chapter.title}`,
      `章节正文：${chapter.content}`,
      context.project.projectType === "thesis" ? "论文摘要要概括论点和证据。" : "小说摘要要概括剧情推进和人物状态。",
    ].join("\n\n"),
    promptCacheKey: `project-${project.id}-writing-v1`,
  });
  const updated = await prisma.chapter.update({
    where: { id: chapter.id },
    data: { summary: result.content },
  });
  await createChapterVersion(project.id, chapter.id, "summary", result.content, "AI 更新章节摘要");
  return updated;
}

export async function summarizePreviousChapters(project: Project, chapterIndex?: number) {
  const end = chapterIndex ? Math.max(1, chapterIndex - 1) : project.chapterCount;
  const start = Math.max(1, end - 2);
  const chapters = await prisma.chapter.findMany({ where: { projectId: project.id, index: { gte: start, lte: end } }, orderBy: { index: "asc" } });
  const context = await loadContext(project.id);
  const result = await callLLM({
    projectId: project.id,
    taskType: "summarizePreviousChapters",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: summarizeUserPrompt(context, chapters),
    promptCacheKey: `project-${project.id}-writing-v1`,
  });
  return prisma.projectSummary.create({
    data: { projectId: project.id, chapterStart: start, chapterEnd: end, summary: result.content, characterStates: "", openThreads: "" },
  });
}

export async function researchTopic(project: Project, query: string, chapterId?: string) {
  const result = await webSearch(query);
  return prisma.researchNote.create({
    data: {
      projectId: project.id,
      query,
      title: result.title,
      summary: `摘要：${result.summary}\n\n关键事实：${result.keyFacts.join("；")}\n\n写作灵感：${result.inspiration}`,
      sourceUrl: result.sourceUrl,
      sourceName: result.sourceName ?? "",
      tags: "",
      usedInChapterIds: chapterId ? JSON.stringify([chapterId]) : "[]",
    },
  });
}

export async function citeResearchNote(projectId: string, noteId: string, chapterId: string) {
  const note = await prisma.researchNote.findFirstOrThrow({ where: { id: noteId, projectId } });
  const used = parseJsonArray(note.usedInChapterIds);
  if (!used.includes(chapterId)) {
    used.push(chapterId);
  }
  return prisma.researchNote.update({
    where: { id: note.id },
    data: { usedInChapterIds: JSON.stringify(used) },
  });
}

export async function runWritingCheck(project: Project, chapter: Chapter | null, checkType: string) {
  const context = await loadContext(project.id, { takeSummaries: 6 });
  const result = await callLLM({
    projectId: project.id,
    taskType: `writingCheck:${checkType}`,
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: checkUserPrompt(context, chapter, checkType),
    responseFormat: "json",
    promptCacheKey: `project-${project.id}-writing-v1`,
  });

  const items = parseCheckItems(result.content);
  await prisma.writingCheck.createMany({
    data: items.map((item) => ({
      projectId: project.id,
      chapterId: chapter?.id,
      checkType,
      severity: item.severity,
      issue: item.issue,
      suggestion: item.suggestion,
      relatedText: item.relatedText,
    })),
  });
  return prisma.writingCheck.findMany({
    where: { projectId: project.id, chapterId: chapter?.id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
}

export async function generateCharacterCard(project: Project, instruction: string) {
  const context = await loadContext(project.id);
  const result = await callLLM({
    projectId: project.id,
    taskType: "generateCharacterCard",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: characterCardUserPrompt(context, instruction),
    promptCacheKey: `project-${project.id}-writing-v1`,
  });
  return result.content;
}

export async function generateWorldSetting(project: Project, instruction: string) {
  const context = await loadContext(project.id);
  const result = await callLLM({
    projectId: project.id,
    taskType: "generateWorldSetting",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: worldSettingUserPrompt(context, instruction),
    promptCacheKey: `project-${project.id}-writing-v1`,
  });
  return result.content;
}

export async function nextChapterSuggestion(project: Project, chapter: Chapter) {
  const context = await loadContext(project.id);
  const result = await callLLM({
    projectId: project.id,
    taskType: "nextChapterSuggestion",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: [
      "请根据当前章节内容生成下一章/下一节写作建议。",
      `当前章节标题：${chapter.title}`,
      `当前章节摘要：${chapter.summary}`,
      `当前正文：${chapter.content}`,
      context.project.projectType === "thesis"
        ? "输出下一节论点、论据、衔接方式和注意事项。"
        : "输出下一章目标、冲突、人物状态、伏笔推进和结尾钩子。",
    ].join("\n\n"),
    promptCacheKey: `project-${project.id}-writing-v1`,
  });
  return result.content;
}

function splitNumberedSections(content: string) {
  const parts = content.split(/\n(?=(?:第\s*)?\d+\s*[章节、.：:]|\*\*\s*(?:第\s*)?\d+\s*[章节])/).filter((part) => part.trim());
  return parts.length ? parts : [content];
}

function extractTitle(section: string) {
  return section.match(/(?:章节标题|标题|节标题)[：:]\s*(.+)/)?.[1]?.trim()
    ?? section.match(/(?:第\s*)?\d+\s*[章节、.：:]\s*(.+)/)?.[1]?.trim()
    ?? null;
}

function normalizeTaskType(mode: string) {
  if (mode.includes("润色")) return "polishChapter";
  if (mode.includes("续写")) return "continueChapter";
  if (mode.includes("重写") || mode.includes("改写")) return "rewriteChapter";
  if (mode.includes("检查")) return "writingCheck";
  return `chapterAction:${mode}`;
}

function stripExplanation(content: string) {
  return content.replace(/^润色后正文[：:\n]/, "").trim();
}

function parseJsonArray(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function parseCheckItems(content: string) {
  try {
    const parsed = JSON.parse(content);
    const items = Array.isArray(parsed) ? parsed : parsed.items;
    if (Array.isArray(items)) {
      return items.map((item) => ({
        severity: ["low", "medium", "high"].includes(item.severity) ? item.severity : "medium",
        issue: String(item.issue ?? "未命名问题"),
        suggestion: String(item.suggestion ?? "请人工复核。"),
        relatedText: String(item.relatedText ?? ""),
      }));
    }
  } catch {
    // fall through
  }
  return [{ severity: "medium", issue: "AI 检查报告", suggestion: content, relatedText: "" }];
}
