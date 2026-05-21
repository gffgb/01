"use client";

import { useState } from "react";
import type { Chapter, ChapterVersion, ResearchNote, WritingCheck } from "@prisma/client";
import { ChevronDown, Search } from "lucide-react";
import { cn, countChineseWords } from "@/lib/utils";
import { AIActionButton } from "../AIActionButton";

type FullChapter = Chapter & { versions: ChapterVersion[] };

export function AIPanel({
  projectType,
  chapter,
  loading,
  aiOutput,
  onAI,
  onUpdateChapter,
  onSetSaveState,
  selectedText,
  targetWords,
  style,
  useResearch,
  setTargetWords,
  setStyle,
  setUseResearch,
  researchNotes,
  checks,
  memoryEnabled,
  setMemoryEnabled,
}: {
  projectType: string;
  chapter: FullChapter;
  loading: string;
  aiOutput: string;
  onAI: (action: string, payload?: Record<string, unknown>) => Promise<unknown>;
  onUpdateChapter: (chapter: Chapter) => void;
  onSetSaveState: (state: "未保存") => void;
  selectedText: string;
  targetWords: number;
  style: string;
  useResearch: boolean;
  setTargetWords: (n: number) => void;
  setStyle: (s: string) => void;
  setUseResearch: (b: boolean) => void;
  researchNotes: ResearchNote[];
  checks: WritingCheck[];
  memoryEnabled: boolean;
  setMemoryEnabled: (b: boolean) => void;
}) {
  const [researchQuery, setResearchQuery] = useState("");
  const isThesis = projectType === "thesis";

  const writingActions = isThesis
    ? ["生成正文", "续写正文", "重写本章", "学术化润色", "降重改写", "扩写正文", "缩写正文"]
    : ["生成正文", "续写当前正文", "重写本章正文", "润色全文", "润色选中文本", "扩写选中文本", "缩写选中文本", "增强对话", "增强画面感", "增强冲突", "增强悬念"];

  const checkTypes = isThesis
    ? ["逻辑漏洞检查", "前后矛盾检查", "段落衔接检查", "结构完整性检查", "学术规范检查", "论点论据一致性检查", "参考文献占位提醒"]
    : ["逻辑漏洞检查", "前后矛盾检查", "人物一致性检查", "世界观冲突检查", "结构完整性检查", "伏笔回收检查", "重复表达检查"];

  const polishActions = isThesis
    ? ["学术化润色", "降重改写", "段落衔接优化"]
    : ["润色全文", "润色选中文本", "增强画面感", "增强对话", "增强冲突"];

  const styleOptions = isThesis
    ? ["学术严谨", "平实", "逻辑严密", "数据驱动"]
    : ["爽文", "细腻", "电影感", "幽默", "压抑", "热血", "悬疑"];

  async function handleAI(action: string, extra?: Record<string, unknown>) {
    await onAI(action, {
      chapterId: chapter.id,
      targetWords,
      style,
      useResearch,
      selectedText,
      ...extra,
    });
  }

  return (
    <aside className="w-80 shrink-0 border-l border-ink-200 bg-white overflow-y-auto">
      <div className="border-b border-ink-200 px-4 py-3">
        <h3 className="text-sm font-semibold text-ink-950">AI 辅助面板</h3>
        <div className="mt-2 flex items-center gap-3 text-xs text-ink-600">
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={useResearch} onChange={(e) => setUseResearch(e.target.checked)} className="rounded" />
            使用资料库
          </label>
          <span>
            选区：{selectedText ? `${countChineseWords(selectedText)} 字` : "无"}
          </span>
        </div>
      </div>

      <div className="scrollbar-thin max-h-[calc(100vh-190px)] overflow-y-auto p-3 space-y-2">
        {/* 1. Chapter Outline */}
        <CollapsibleSection title="当前章节细纲" defaultOpen={false}>
          <textarea
            className="min-h-28 w-full rounded-md border border-ink-200 p-2 text-xs leading-5 resize-y"
            value={chapter.detailedOutline}
            onChange={(e) => {
              onSetSaveState("未保存");
              onUpdateChapter({ ...chapter, detailedOutline: e.target.value });
            }}
            placeholder="暂无细纲，可手动编辑或AI生成..."
          />
          <div className="flex gap-2 mt-2">
            <AIActionButton
              label="AI 生成细纲"
              loading={loading === "generateSingleChapterOutline"}
              onClick={() => handleAI("generateSingleChapterOutline")}
            />
          </div>
        </CollapsibleSection>

        {/* 2. AI Writing */}
        <CollapsibleSection title="AI 写作" defaultOpen={true}>
          <textarea
            className="min-h-20 w-full rounded-md border border-ink-200 p-2 text-xs leading-5 resize-y"
            value={chapter.summary}
            onChange={(e) => {
              onSetSaveState("未保存");
              onUpdateChapter({ ...chapter, summary: e.target.value });
            }}
            placeholder="章节摘要..."
          />
          <div className="grid grid-cols-2 gap-1.5 mt-2">
            <input
              type="number"
              className="h-8 rounded-md border border-ink-200 px-2 text-xs"
              value={targetWords}
              onChange={(e) => setTargetWords(Number(e.target.value))}
              title="目标字数"
            />
            <select
              className="h-8 rounded-md border border-ink-200 px-1 text-xs"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
            >
              {styleOptions.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-2">
            {writingActions.slice(0, 4).map((action) => (
              <AIActionButton
                key={action}
                label={action}
                loading={loading === action}
                onClick={() => {
                  const isCheck = action.includes("检查");
                  const apiAction = isCheck ? "runWritingCheck" : "chapterAction";
                  const result = handleAI(apiAction, { mode: action, checkType: isCheck ? action : undefined });
                  return result;
                }}
              />
            ))}
          </div>
          {writingActions.length > 4 && (
            <div className="grid grid-cols-2 gap-1.5 mt-1.5">
              {writingActions.slice(4).map((action) => (
                <button
                  key={action}
                  disabled={Boolean(loading)}
                  className="min-h-7 rounded-md border border-ink-200 bg-white px-1.5 py-1 text-[11px] hover:bg-ink-50 disabled:opacity-50"
                  onClick={() => {
                    const isCheck = action.includes("检查");
                    handleAI(isCheck ? "runWritingCheck" : "chapterAction", {
                      mode: action,
                      checkType: isCheck ? action : undefined,
                    });
                  }}
                >
                  {action}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-1.5 mt-2">
            <AIActionButton
              label="更新摘要"
              variant="secondary"
              loading={loading === "updateChapterSummary"}
              onClick={() => handleAI("updateChapterSummary")}
            />
            <AIActionButton
              label="下一节建议"
              variant="secondary"
              loading={loading === "nextChapterSuggestion"}
              onClick={() => handleAI("nextChapterSuggestion")}
            />
          </div>
        </CollapsibleSection>

        {/* 3. Polish */}
        <CollapsibleSection title="润色" defaultOpen={false}>
          <div className="grid grid-cols-2 gap-1.5">
            {polishActions.map((action) => (
              <button
                key={action}
                disabled={Boolean(loading)}
                className="min-h-7 rounded-md border border-ink-200 bg-white px-1.5 py-1 text-[11px] hover:bg-ink-50 disabled:opacity-50"
                onClick={() => handleAI("chapterAction", { mode: action })}
              >
                {action}
              </button>
            ))}
          </div>
        </CollapsibleSection>

        {/* 4. Checks */}
        <CollapsibleSection title="检查" defaultOpen={false}>
          <div className="grid grid-cols-2 gap-1.5">
            {checkTypes.map((type) => (
              <button
                key={type}
                disabled={Boolean(loading)}
                className="min-h-7 rounded-md border border-ink-200 bg-white px-1.5 py-1 text-[11px] hover:bg-ink-50 disabled:opacity-50"
                onClick={() => handleAI("runWritingCheck", { checkType: type })}
              >
                {type}
              </button>
            ))}
          </div>
          {checks.length > 0 && (
            <div className="mt-2 space-y-1.5">
              {checks.slice(0, 5).map((c) => (
                <div key={c.id} className="rounded border border-ink-200 bg-ink-50 p-2 text-[11px] leading-4">
                  <span className="font-medium">{c.checkType}:</span> {c.issue}
                  {c.suggestion && <div className="mt-0.5 text-ink-600">{c.suggestion}</div>}
                </div>
              ))}
            </div>
          )}
        </CollapsibleSection>

        {/* 5. Research */}
        <CollapsibleSection title="资料库" defaultOpen={false}>
          <div className="flex gap-1.5 mb-2">
            <Search className="mt-1.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
            <input
              className="h-7 min-w-0 flex-1 rounded-md border border-ink-200 px-2 text-xs"
              value={researchQuery}
              onChange={(e) => setResearchQuery(e.target.value)}
              placeholder="输入资料查询问题"
            />
            <AIActionButton
              label="查"
              loading={loading === "researchTopic"}
              onClick={() => handleAI("researchTopic", { query: researchQuery })}
            />
          </div>
          <div className="space-y-1.5">
            {researchNotes.slice(0, 5).map((note) => (
              <div key={note.id} className="rounded border border-ink-200 bg-ink-50 p-2 text-[11px] leading-4">
                <div className="font-medium">{note.title}</div>
                <div className="mt-0.5 line-clamp-2 text-ink-600">{note.summary}</div>
                <button
                  className="mt-1 rounded border border-ink-200 bg-white px-1.5 py-0.5 text-[10px]"
                  onClick={() => handleAI("citeResearchNote", { noteId: note.id, chapterId: chapter.id })}
                >
                  引用到本章
                </button>
              </div>
            ))}
          </div>
        </CollapsibleSection>

        {/* 6. Memory */}
        <CollapsibleSection title="项目记忆" defaultOpen={false}>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={memoryEnabled}
              onChange={(e) => setMemoryEnabled(e.target.checked)}
              className="rounded"
            />
            本次写作使用项目记忆
          </label>
          <p className="mt-1 text-[11px] text-ink-500">
            启用后，AI 写作时会自动引用项目对话中已确定的设定。
          </p>
        </CollapsibleSection>

        {/* AI Output */}
        {aiOutput && (
          <CollapsibleSection title="AI 返回" defaultOpen={true}>
            <pre className="whitespace-pre-wrap rounded-md bg-ink-50 p-3 text-[11px] leading-5 max-h-64 overflow-y-auto">
              {aiOutput}
            </pre>
          </CollapsibleSection>
        )}
      </div>
    </aside>
  );
}

function CollapsibleSection({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-ink-200 rounded-md overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full px-3 py-2 text-xs font-medium text-ink-700 hover:bg-ink-50"
      >
        {title}
        <ChevronDown
          className={cn("h-3 w-3 transition-transform", open && "rotate-180")}
        />
      </button>
      {open && <div className="px-3 pb-3 space-y-2">{children}</div>}
    </div>
  );
}
