import type { Character, Chapter, ConversationSummary, Foreshadowing, Project, ProjectSummary, ResearchNote, WorldItem } from "@prisma/client";
import { summaryTypeLabels } from "./memory";

export type WritingContext = {
  project: Project;
  characters?: Character[];
  worldItems?: WorldItem[];
  researchNotes?: ResearchNote[];
  foreshadowings?: Foreshadowing[];
  previousSummaries?: ProjectSummary[];
  memoryContext?: ConversationSummary[];
  useResearch?: boolean;
};

export function baseSystemPrompt(projectType: string) {
  if (projectType === "thesis") {
    return [
      "你是专业中文学术写作助手，擅长论文结构、论证逻辑、学术表达和一致性检查。",
      "必须保持论点、证据、目录、摘要、结论之间一致。",
      "不得编造真实参考文献；需要文献时用清晰占位提醒。",
      "默认输出中文，结构清晰，避免空泛套话。",
    ].join("\n");
  }

  return [
    "你是专业中文长篇小说写作工作台助手，擅长商业网文结构、人物一致性、世界观连续性和章节节奏。",
    "必须保护已锁定设定，保持人物性格、世界观规则、时间线和前文摘要连续。",
    "默认输出中文，内容要可直接保存到写作项目中。",
    "不要在输出前添加与任务无关的寒暄。",
  ].join("\n");
}

export function stableRulesPrompt(projectType: string, outputFormat = "结构化 Markdown") {
  const common = [
    "【固定输出规则】",
    `输出格式：${outputFormat}`,
    "质量标准：具体、可执行、避免泛泛而谈。",
    "连续性标准：不得违背项目设定、人物卡、世界观、前文摘要和资料库约束。",
    "缓存稳定性要求：不要依赖当前时间、随机 ID 或临时标题。",
  ];

  if (projectType === "thesis") {
    common.push("论文要求：观点明确，段落衔接自然，术语一致，事实和数据不可臆造。");
  } else {
    common.push("小说要求：剧情推进清晰，冲突明确，有画面感，对话自然，结尾保留阅读期待。");
  }

  return common.join("\n");
}

export function projectContextPrompt({
  project,
  characters = [],
  worldItems = [],
  researchNotes = [],
  foreshadowings = [],
  previousSummaries = [],
  memoryContext = [],
  useResearch = true,
}: WritingContext) {
  const projectType = project.projectType ?? "novel";
  const projectBlock =
    projectType === "thesis"
      ? [
          "【论文项目】",
          `题目：${project.title}`,
          `研究方向/类型：${project.genre}`,
          `目标读者：${project.targetAudience}`,
          `摘要/问题意识：${project.thesisAbstract || project.premise}`,
          `目录：${project.thesisDirectory || "暂无"}`,
          `数据方法：${project.thesisMethods || "暂无"}`,
          `实证结果：${project.thesisFindings || "暂无"}`,
          `参考文献要求：${project.thesisReferences || "暂无"}`,
          `写作风格：${project.styleGuide}`,
        ].join("\n")
      : [
          "【小说项目】",
          `标题：${project.title}`,
          `类型：${project.genre}`,
          `目标读者：${project.targetAudience}`,
          `一句话梗概：${project.premise}`,
          `主角设定：${project.protagonist}`,
          `反派设定：${project.antagonist}`,
          `世界观设定：${project.worldSetting}`,
          `核心冲突：${project.coreConflict}`,
          `情绪基调：${project.tone}`,
          `文风要求：${project.styleGuide}`,
          `预计卷数：${project.volumeCount}`,
          `预计章节数：${project.chapterCount}`,
          `每章目标字数：${project.wordsPerChapter}`,
        ].join("\n");

  return [
    projectBlock,
    "",
    "【人物卡】",
    characters.length
      ? characters.map((c) => `- ${c.name}（${c.role}）：性格=${c.personality}；动机=${c.motivation}；能力=${c.ability}；弱点=${c.weakness}；关系=${c.relationship}；成长线=${c.arc}；锁定=${c.isLocked ? "是" : "否"}`).join("\n")
      : "暂无人物卡。",
    "",
    "【世界观/设定库】",
    worldItems.length
      ? worldItems.map((w) => `- [${w.category}] ${w.title}：${w.content}；锁定=${w.isLocked ? "是" : "否"}`).join("\n")
      : "暂无设定库条目。",
    "",
    "【前文摘要】",
    previousSummaries.length
      ? previousSummaries.map((s) => `- 第 ${s.chapterStart}-${s.chapterEnd} 章：${s.summary}\n人物状态：${s.characterStates}\n未解决线索：${s.openThreads}`).join("\n")
      : "暂无前文摘要。",
    "",
    "【伏笔管理】",
    foreshadowings.length
      ? foreshadowings.map((f) => `- ${f.title}：${f.description}；埋设=${f.plantedChapter ?? "未定"}；回收=${f.revealChapter ?? "未定"}；状态=${f.status}；回收说明=${f.payoff}`).join("\n")
      : "暂无伏笔记录。",
    "",
    "【资料库】",
    useResearch && researchNotes.length
      ? researchNotes.slice(0, 10).map((r) => `- ${r.title}：${r.summary} 来源：${r.sourceName || r.sourceUrl || "未记录"}`).join("\n")
      : "本次不引用资料库或暂无资料。",
    "",
    "【项目记忆】",
    memoryContext.length
      ? memoryContext.map((m) => {
          const label = (summaryTypeLabels as Record<string, string>)[m.summaryType] ?? m.summaryType;
          return `[${label}] ${m.title}\n${m.content.slice(0, 2000)}`;
        }).join("\n\n")
      : "暂无项目记忆。",
  ].join("\n");
}

export function memoryContextPrompt(memoryContext: ConversationSummary[]) {
  if (!memoryContext.length) return "";
  return [
    "【项目记忆】",
    ...memoryContext.map((m) => {
      const label = (summaryTypeLabels as Record<string, string>)[m.summaryType] ?? m.summaryType;
      return `[${label}] ${m.title}\n${m.content.slice(0, 2000)}`;
    }),
  ].join("\n\n");
}

export function mainOutlineUserPrompt(context: WritingContext) {
  return [
    stableRulesPrompt(context.project.projectType, "结构化 Markdown"),
    projectContextPrompt(context),
    "",
    context.project.projectType === "thesis"
      ? "请生成论文总纲，包含研究问题、核心论点、章节结构、方法路径、证据安排、可能创新点、风险与修改建议。"
      : "请生成小说总大纲，包含小说定位、核心卖点、世界观、主角成长线、主要人物关系、多阶段剧情结构、每卷剧情目标、主要反转、爽点/虐点/悬念点、结局方向。",
  ].join("\n\n");
}

export function chapterOutlinesUserPrompt(context: WritingContext, mainOutline: string, count: number) {
  return [
    stableRulesPrompt(context.project.projectType, "按章节编号输出结构化 Markdown"),
    projectContextPrompt(context),
    "【总大纲】",
    mainOutline,
    "",
    context.project.projectType === "thesis"
      ? `请根据目录和总纲生成前 ${count} 个小节/章节大纲。每节包含：编号、标题、论点、论据安排、段落结构、需要补充的数据/文献、衔接句建议。`
      : `请生成前 ${count} 章章节细纲。每章包含：章节编号、章节标题、本章目标、本章冲突、场景安排、出场人物、剧情推进、伏笔、爽点或情绪爆点、结尾钩子。`,
  ].join("\n\n");
}

export function chapterDraftUserPrompt(context: WritingContext, chapter: Chapter, targetWords: number, pov: string, style: string) {
  return [
    stableRulesPrompt(context.project.projectType, "只输出正文"),
    projectContextPrompt(context),
    "【当前章节】",
    `编号：${chapter.index}`,
    `标题：${chapter.title}`,
    `摘要：${chapter.summary}`,
    `细纲：${chapter.detailedOutline}`,
    "",
    context.project.projectType === "thesis"
      ? `请根据本节大纲写论文正文，目标约 ${targetWords} 字。要求学术表达、论证清晰、不要编造文献。`
      : `请严格根据本章细纲写章节正文，目标约 ${targetWords} 字，视角：${pov}，风格：${style}。不要跳剧情，保持人物和世界观一致。`,
  ].join("\n\n");
}

export function editUserPrompt(context: WritingContext, chapter: Chapter, mode: string, selectedText: string, instruction = "") {
  return [
    stableRulesPrompt(context.project.projectType, "输出改写后的文本，并附简短修改说明"),
    projectContextPrompt(context),
    "【当前章节】",
    `标题：${chapter.title}`,
    `摘要：${chapter.summary}`,
    `细纲：${chapter.detailedOutline}`,
    `正文：${chapter.content}`,
    "",
    selectedText ? `【选中文本】\n${selectedText}` : "【选中文本】无，操作作用于全文。",
    "",
    `【操作】${mode}`,
    instruction ? `【补充指令】${instruction}` : "",
    "要求：不改变核心事实/剧情，不新增重大设定，保持连续性。",
  ].join("\n\n");
}

export function summarizeUserPrompt(context: WritingContext, chapters: Chapter[]) {
  return [
    stableRulesPrompt(context.project.projectType, "结构化 Markdown"),
    projectContextPrompt(context),
    "【需要总结的章节】",
    chapters.map((c) => `第 ${c.index} 章 ${c.title}\n摘要：${c.summary}\n正文片段：${c.content.slice(0, 5000)}`).join("\n\n"),
    "请生成前文摘要，包含剧情/论点进展、人物/概念状态、时间线/论证链、未解决线索、后续必须保持的约束。",
  ].join("\n\n");
}

export function checkUserPrompt(context: WritingContext, chapter: Chapter | null, checkType: string) {
  return [
    stableRulesPrompt(context.project.projectType, "JSON 数组"),
    "请只返回 JSON 数组，每个元素包含 severity、issue、suggestion、relatedText。",
    projectContextPrompt(context),
    chapter
      ? `【当前章节】\n标题：${chapter.title}\n摘要：${chapter.summary}\n细纲：${chapter.detailedOutline}\n正文：${chapter.content}`
      : "【当前章节】未指定，请检查整个项目上下文。",
    `【检查类型】${checkType}`,
  ].join("\n\n");
}

export function characterCardUserPrompt(context: WritingContext, instruction: string) {
  return [
    stableRulesPrompt(context.project.projectType, "结构化 Markdown"),
    projectContextPrompt(context),
    `请根据指令生成人物卡：${instruction}`,
    "字段包含：姓名、角色、外貌、性格、动机、能力、弱点、关系、成长线、备注。",
  ].join("\n\n");
}

export function worldSettingUserPrompt(context: WritingContext, instruction: string) {
  return [
    stableRulesPrompt(context.project.projectType, "结构化 Markdown"),
    projectContextPrompt(context),
    `请根据指令生成设定条目：${instruction}`,
    "字段包含：标题、分类、内容、与主线关系、限制规则、可用冲突。",
  ].join("\n\n");
}
