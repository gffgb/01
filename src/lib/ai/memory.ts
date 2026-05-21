import type { ConversationSummary, Project } from "@prisma/client";
import { prisma } from "@/lib/db";
import { callLLM } from "./provider";
import { baseSystemPrompt } from "./prompts";

export const SUMMARY_TYPES = [
  "project_overview",
  "outline_decisions",
  "character_memory",
  "world_memory",
  "plot_timeline",
  "style_guide",
  "research_memory",
  "unresolved_issues",
  "thesis_logic",
  "writing_preferences",
] as const;

export type SummaryType = (typeof SUMMARY_TYPES)[number];

export const summaryTypeLabels: Record<SummaryType, string> = {
  project_overview: "项目整体总结",
  outline_decisions: "大纲决策总结",
  character_memory: "人物设定总结",
  world_memory: "世界观设定总结",
  plot_timeline: "剧情时间线总结",
  style_guide: "文风总结",
  research_memory: "资料总结",
  unresolved_issues: "未解决问题",
  thesis_logic: "论文逻辑总结",
  writing_preferences: "用户写作偏好总结",
};

const summaryTypePrompts: Record<SummaryType, string> = {
  project_overview: "总结项目的整体情况：主题、类型、目标、核心创意、当前进度、主要章节状态。区分已确定的内容和待确认的内容。",
  outline_decisions: "提取所有已确定的大纲决策：各章节/各节的标题、核心内容、剧情目标/论点方向。区分已确定和待调整的部分。",
  character_memory: "总结所有已确定的人物设定：姓名、角色、性格、动机、能力、弱点、关系、成长线。标注哪些已锁定。",
  world_memory: "总结世界观设定：规则体系、地理、历史、文化、势力。标注已锁定和待补充的条目。",
  plot_timeline: "整理剧情时间线：各章节关键事件、因果链、伏笔埋设和回收节点。论文模式下改为论证逻辑链。",
  style_guide: "提取写作风格规则：文风、语气、视角、段落节奏、对话风格、学术规范。尽量具体可执行。",
  research_memory: "汇总所有资料笔记：已查资料的关键事实、引用到哪一章、哪些资料还需要补充。",
  unresolved_issues: "列出所有未解决的问题：前后矛盾、设定冲突、未回收伏笔、需要补写的过渡、论文中需要核实的论点。",
  thesis_logic: "论文特有：梳理论文章节的论证链、论点-论据对应关系、研究方法-结论一致性、创新点。",
  writing_preferences: "总结用户的写作偏好：字数目标、风格偏好、常用指令、反馈模式。",
};

export async function saveConversationMessage(
  projectId: string,
  role: string,
  content: string,
  taskType: string,
  chapterId?: string,
) {
  if (!content || content.trim().length === 0) return null;
  return prisma.conversationMessage.create({
    data: {
      projectId,
      role,
      content: content.slice(0, 50000),
      taskType,
      chapterId: chapterId ?? null,
      metadata: "{}",
    },
  });
}

export async function getProjectMemoryContext(projectId: string) {
  return prisma.conversationSummary.findMany({
    where: { projectId, isActive: true },
    orderBy: { updatedAt: "desc" },
  });
}

export async function countMessagesSinceLastSummary(projectId: string) {
  const latestSummary = await prisma.conversationSummary.findFirst({
    where: { projectId },
    orderBy: { updatedAt: "desc" },
    select: { updatedAt: true },
  });

  const where = latestSummary
    ? { projectId, createdAt: { gt: latestSummary.updatedAt } }
    : { projectId };

  return prisma.conversationMessage.count({ where });
}

export async function shouldPromptMemoryUpdate(projectId: string) {
  const count = await countMessagesSinceLastSummary(projectId);
  return count > 20;
}

export async function summarizeRecentMessages(project: Project, count = 50) {
  const messages = await prisma.conversationMessage.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    take: count,
  });

  if (messages.length === 0) return "暂无对话记录可总结。";

  const reversed = messages.reverse();
  const conversationText = reversed
    .map((m) => `[${m.role === "user" ? "用户" : "AI"}] (${m.taskType}) ${new Date(m.createdAt).toLocaleString("zh-CN")}\n${m.content.slice(0, 3000)}`)
    .join("\n\n---\n\n");

  const result = await callLLM({
    projectId: project.id,
    taskType: "summarizeRecentMessages",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: [
      "请总结以下最近的写作对话，提取关键决策和已确定内容。",
      "要求：",
      "- 提取已经确定的设定",
      '- 区分"已确定内容"和"待确认内容"',
      "- 不要编造用户没有说过的信息",
      "- 保留关键人物、世界观、剧情走向、论文结构、写作风格",
      "- 删除重复内容",
      "- 输出结构清晰",
      "",
      `项目类型：${project.projectType === "thesis" ? "论文" : "小说"}`,
      `项目标题：${project.title}`,
      "",
      "【最近对话】",
      conversationText,
    ].join("\n"),
    maxTokens: 4096,
  });

  return result.content;
}

export async function summarizeFullHistory(project: Project) {
  const total = await prisma.conversationMessage.count({ where: { projectId: project.id } });
  if (total === 0) return "暂无对话记录。";

  const take = 80;
  const batches = Math.ceil(total / take);
  const batchSummaries: string[] = [];

  for (let i = 0; i < batches; i++) {
    const messages = await prisma.conversationMessage.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "asc" },
      skip: i * take,
      take,
    });

    const conversationText = messages
      .map((m) => `[${m.role === "user" ? "用户" : "AI"}] (${m.taskType})\n${m.content.slice(0, 2000)}`)
      .join("\n\n---\n\n");

    const result = await callLLM({
      projectId: project.id,
      taskType: "summarizeFullHistory",
      systemPrompt: baseSystemPrompt(project.projectType),
      userPrompt: [
        `请总结以下第 ${i + 1}/${batches} 批对话（共 ${total} 条消息中的第 ${i * take + 1}-${Math.min((i + 1) * take, total)} 条）。`,
        "提取关键决策、设定和已确定内容。",
        "",
        conversationText,
      ].join("\n"),
      maxTokens: 4096,
    });

    batchSummaries.push(result.content);
  }

  if (batches === 1) return batchSummaries[0];

  const finalResult = await callLLM({
    projectId: project.id,
    taskType: "summarizeFullHistory",
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: [
      "请将以下多批对话总结合并为一份完整的项目历史总结。",
      "去重、归类、保留所有已确定设定。",
      "",
      batchSummaries.map((s, i) => `【第 ${i + 1} 批总结】\n${s}`).join("\n\n"),
    ].join("\n"),
    maxTokens: 8192,
  });

  return finalResult.content;
}

export async function upsertMemorySummary(
  projectId: string,
  summaryType: string,
  title: string,
  content: string,
) {
  const existing = await prisma.conversationSummary.findFirst({
    where: { projectId, summaryType },
    orderBy: { version: "desc" },
  });

  if (existing) {
    return prisma.conversationSummary.update({
      where: { id: existing.id },
      data: {
        title,
        content,
        version: existing.version + 1,
        isActive: true,
      },
    });
  }

  return prisma.conversationSummary.create({
    data: {
      projectId,
      summaryType,
      title,
      content,
      version: 1,
      isActive: true,
    },
  });
}

export async function generateMemorySummary(project: Project, summaryType: SummaryType) {
  const messages = await prisma.conversationMessage.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const conversationText = messages.length > 0
    ? messages.reverse().map((m) => `[${m.role === "user" ? "用户" : "AI"}] ${m.content.slice(0, 2000)}`).join("\n\n---\n\n")
    : "暂无对话记录。";

  const projectContext = [
    `项目标题：${project.title}`,
    `项目类型：${project.projectType === "thesis" ? "论文" : "小说"}`,
    `类型/方向：${project.genre}`,
    `故事梗概/论文问题：${project.premise}`,
    `风格要求：${project.styleGuide}`,
    project.projectType === "novel"
      ? `主角：${project.protagonist}\n世界观：${project.worldSetting}\n核心冲突：${project.coreConflict}`
      : `论文目录：${project.thesisDirectory}\n方法：${project.thesisMethods}\n参考文献要求：${project.thesisReferences}`,
  ].join("\n");

  const label = summaryTypeLabels[summaryType];
  const typePrompt = summaryTypePrompts[summaryType];

  const result = await callLLM({
    projectId: project.id,
    taskType: `generateMemory:${summaryType}`,
    systemPrompt: baseSystemPrompt(project.projectType),
    userPrompt: [
      `请为项目生成"${label}"。`,
      "",
      typePrompt,
      "",
      "【项目设定】",
      projectContext,
      "",
      "【历史对话】",
      conversationText,
      "",
      "要求：只记录已确定的设定。不要编造用户没说的信息。如有不确定的内容，标注为待确认。输出 Markdown 格式。",
    ].join("\n"),
    maxTokens: 4096,
  });

  return upsertMemorySummary(project.id, summaryType, label, result.content);
}

export async function generateAllMemories(project: Project) {
  const results: ConversationSummary[] = [];
  const types = project.projectType === "thesis"
    ? SUMMARY_TYPES
    : SUMMARY_TYPES.filter((t) => t !== "thesis_logic");

  for (const summaryType of types) {
    const summary = await generateMemorySummary(project, summaryType);
    results.push(summary);
  }

  return results;
}

export async function toggleMemoryActive(summaryId: string, isActive: boolean) {
  return prisma.conversationSummary.update({
    where: { id: summaryId },
    data: { isActive },
  });
}
