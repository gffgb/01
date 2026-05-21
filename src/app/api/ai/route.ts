import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";
import type { AIAction } from "@/types";
import { callLLM } from "@/lib/ai/provider";
import {
  applyChapterAIAction,
  citeResearchNote,
  generateChapterDraft,
  generateChapterOutlines,
  generateCharacterCard,
  generateMainOutline,
  generateSingleChapterOutline,
  generateWorldSetting,
  nextChapterSuggestion,
  researchTopic,
  runWritingCheck,
  summarizePreviousChapters,
  updateChapterSummary,
} from "@/lib/ai/workflows";
import {
  generateMemorySummary,
  saveConversationMessage,
  summarizeFullHistory,
  summarizeRecentMessages,
  type SummaryType,
} from "@/lib/ai/memory";

const VALID_SUMMARY_TYPES: SummaryType[] = [
  "project_overview", "outline_decisions", "character_memory",
  "world_memory", "plot_timeline", "style_guide", "research_memory",
  "unresolved_issues", "thesis_logic", "writing_preferences",
];

type Payload = {
  action: AIAction;
  projectId?: string;
  chapterId?: string;
  noteId?: string;
  count?: number;
  targetWords?: number;
  pov?: string;
  style?: string;
  mode?: string;
  instruction?: string;
  selectedText?: string;
  query?: string;
  checkType?: string;
  useResearch?: boolean;
  summaryType?: string;
};

export async function POST(request: Request) {
  try {
    const payload = await safeJson<Payload>(request);

    if (payload.action === "test") {
      const result = await callLLM({
        taskType: "testConnection",
        systemPrompt: "你是连接测试助手。",
        userPrompt: "请只回复：连接成功",
        temperature: 0,
        maxTokens: 32,
      });
      return jsonResponse({ result });
    }

    if (!payload.projectId) {
      return errorResponse(new Error("缺少 projectId"), 400);
    }

    const project = await prisma.project.findUniqueOrThrow({ where: { id: payload.projectId } });

    // --- Memory actions (no chapter needed) ---

    if (payload.action === "summarizeRecentMessages") {
      const userContent = buildUserContent(payload);
      const result = await summarizeRecentMessages(project, payload.count);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "summarizeRecentMessages"),
        saveConversationMessage(project.id, "assistant", result, "summarizeRecentMessages"),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "summarizeFullHistory") {
      const userContent = buildUserContent(payload);
      const result = await summarizeFullHistory(project);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "summarizeFullHistory"),
        saveConversationMessage(project.id, "assistant", result, "summarizeFullHistory"),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "generateMemorySummary") {
      if (!payload.summaryType || !VALID_SUMMARY_TYPES.includes(payload.summaryType as SummaryType)) {
        return errorResponse(new Error(`无效 summaryType: ${payload.summaryType}`), 400);
      }
      const userContent = buildUserContent(payload);
      const result = await generateMemorySummary(project, payload.summaryType as SummaryType);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "generateMemorySummary"),
        saveConversationMessage(project.id, "assistant", result.content, "generateMemorySummary"),
      ]);
      return jsonResponse({ result });
    }

    // --- Project-level actions ---

    if (payload.action === "generateMainOutline") {
      const userContent = buildUserContent(payload);
      const result = await generateMainOutline(project);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "generateMainOutline"),
        saveConversationMessage(project.id, "assistant", result.content, "generateMainOutline"),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "generateChapterOutlines") {
      const main = await prisma.outline.findFirst({ where: { projectId: project.id, type: "main", isActive: true }, orderBy: { version: "desc" } });
      const userContent = buildUserContent(payload);
      const result = await generateChapterOutlines(project, main?.content ?? project.premise, payload.count ?? 10);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "generateChapterOutlines"),
        saveConversationMessage(project.id, "assistant", result.content, "generateChapterOutlines"),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "researchTopic") {
      const userContent = `查询资料：${payload.query ?? ""}`;
      const result = await researchTopic(project, payload.query ?? "", payload.chapterId);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "researchTopic"),
        saveConversationMessage(project.id, "assistant", result.summary, "researchTopic"),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "citeResearchNote") {
      if (!payload.chapterId || !payload.noteId) return errorResponse(new Error("缺少 chapterId 或 noteId"), 400);
      return jsonResponse({ result: await citeResearchNote(project.id, payload.noteId, payload.chapterId) });
    }

    if (payload.action === "summarizePreviousChapters") {
      return jsonResponse({ result: await summarizePreviousChapters(project, payload.count) });
    }

    if (payload.action === "generateCharacterCard") {
      const userContent = `生成人物卡：${payload.instruction ?? "基于项目设定补全关键人物"}`;
      const result = await generateCharacterCard(project, payload.instruction ?? "");
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "generateCharacterCard"),
        saveConversationMessage(project.id, "assistant", result, "generateCharacterCard"),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "generateWorldSetting") {
      const userContent = `生成世界观设定：${payload.instruction ?? "补全关键设定"}`;
      const result = await generateWorldSetting(project, payload.instruction ?? "");
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "generateWorldSetting"),
        saveConversationMessage(project.id, "assistant", result, "generateWorldSetting"),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "batchGenerateDrafts") {
      const chapters = await prisma.chapter.findMany({
        where: { projectId: project.id, status: { in: ["planned", "outlined", "drafted"] } },
        orderBy: { index: "asc" },
        take: payload.count ?? 10,
      });
      const results = [];
      for (const chapter of chapters) {
        const previous = await prisma.projectSummary.findMany({ where: { projectId: project.id, chapterEnd: { lt: chapter.index } }, orderBy: { chapterEnd: "desc" }, take: 3 });
        const drafted = await generateChapterDraft(project, chapter, previous.map((s: { summary: string }) => s.summary).join("\n"), payload.targetWords, payload.pov, payload.style, payload.useResearch ?? true);
        results.push({ id: drafted.id, index: drafted.index, title: drafted.title, wordCount: drafted.wordCount });
        await summarizePreviousChapters(project, drafted.index + 1);
      }
      return jsonResponse({ result: results });
    }

    // --- Chapter-level actions ---

    if (!payload.chapterId) {
      return errorResponse(new Error("缺少 chapterId"), 400);
    }

    const chapter = await prisma.chapter.findUniqueOrThrow({ where: { id: payload.chapterId } });

    if (payload.action === "generateSingleChapterOutline") {
      const userContent = `为第${chapter.index}章"${chapter.title}"生成细纲`;
      const result = await generateSingleChapterOutline(project, chapter);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "generateSingleChapterOutline", chapter.id),
        saveConversationMessage(project.id, "assistant", result.detailedOutline, "generateSingleChapterOutline", chapter.id),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "generateChapterDraft") {
      const previous = await prisma.projectSummary.findMany({ where: { projectId: project.id, chapterEnd: { lt: chapter.index } }, orderBy: { chapterEnd: "desc" }, take: 3 });
      const userContent = `为第${chapter.index}章"${chapter.title}"生成正文，目标${payload.targetWords ?? project.wordsPerChapter}字`;
      const result = await generateChapterDraft(project, chapter, previous.map((s: { summary: string }) => s.summary).join("\n"), payload.targetWords, payload.pov, payload.style, payload.useResearch ?? true);
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, "generateChapterDraft", chapter.id),
        saveConversationMessage(project.id, "assistant", result.content, "generateChapterDraft", chapter.id),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "updateChapterSummary") {
      const result = await updateChapterSummary(project, chapter);
      return jsonResponse({ result });
    }

    if (payload.action === "runWritingCheck" || payload.action === "checkConsistency") {
      const checkType = payload.checkType ?? payload.mode ?? "逻辑漏洞检查";
      const userContent = `对第${chapter.index}章进行${checkType}`;
      const result = await runWritingCheck(project, chapter, checkType);
      const assistantContent = result.map((c: { issue: string; suggestion: string }) => `问题: ${c.issue}\n建议: ${c.suggestion}`).join("\n\n");
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, `writingCheck:${checkType}`, chapter.id),
        saveConversationMessage(project.id, "assistant", assistantContent, `writingCheck:${checkType}`, chapter.id),
      ]);
      return jsonResponse({ result });
    }

    if (payload.action === "nextChapterSuggestion") {
      const result = await nextChapterSuggestion(project, chapter);
      return jsonResponse({ result });
    }

    if (["chapterAction", "polishChapter", "rewriteChapter", "continueChapter"].includes(payload.action)) {
      const mode = payload.mode ?? defaultMode(payload.action);
      const userContent = payload.selectedText
        ? `对选中文本执行：${mode}\n选中文本：${payload.selectedText.slice(0, 500)}${payload.selectedText.length > 500 ? "..." : ""}`
        : `对第${chapter.index}章执行：${mode}`;
      const result = await applyChapterAIAction(
        project,
        chapter,
        mode,
        payload.instruction ?? "",
        payload.selectedText ?? "",
        payload.useResearch ?? true,
      );
      let assistantContent = "";
      if (typeof result === "string") assistantContent = result;
      else if (result && typeof result === "object" && "content" in result) assistantContent = (result as { content: string }).content;
      await Promise.all([
        saveConversationMessage(project.id, "user", userContent, mode, chapter.id),
        saveConversationMessage(project.id, "assistant", assistantContent, mode, chapter.id),
      ]);
      return jsonResponse({ result });
    }

    return errorResponse(new Error(`未知 AI action：${payload.action}`), 400);
  } catch (error) {
    return errorResponse(error);
  }
}

function buildUserContent(payload: Payload) {
  const parts: string[] = [];
  if (payload.mode) parts.push(`操作：${payload.mode}`);
  if (payload.instruction) parts.push(`指令：${payload.instruction}`);
  if (payload.query) parts.push(`查询：${payload.query}`);
  if (payload.selectedText) parts.push(`选中文本：${payload.selectedText.slice(0, 500)}${payload.selectedText.length > 500 ? "..." : ""}`);
  if (payload.checkType) parts.push(`检查类型：${payload.checkType}`);
  if (payload.summaryType) parts.push(`总结类型：${payload.summaryType}`);
  if (payload.targetWords) parts.push(`目标字数：${payload.targetWords}`);
  if (payload.style) parts.push(`风格：${payload.style}`);
  return parts.join("；") || `执行操作：${payload.action}`;
}

function defaultMode(action: string) {
  if (action === "polishChapter") return "润色全文";
  if (action === "rewriteChapter") return "重写本章正文";
  if (action === "continueChapter") return "续写当前正文";
  return "AI 辅助";
}
