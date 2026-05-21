"use client";

import { useRef } from "react";
import type { Chapter, ChapterVersion } from "@prisma/client";
import { Save } from "lucide-react";
import { cn, countChineseWords } from "@/lib/utils";

type SaveState = "未保存" | "保存中" | "已保存" | "保存失败";

const STATUS_LABELS: Record<string, string> = {
  planned: "未开始",
  outlined: "已有细纲",
  drafted: "已起草",
  polished: "已润色",
  final: "已完成",
};

export function EditorPanel({
  chapter,
  saveState,
  onUpdateChapter,
  onSaveVersion,
  onSetSaveState,
  onSetSelectedText,
  projectType,
}: {
  chapter: Chapter & { versions: ChapterVersion[] };
  saveState: SaveState;
  onUpdateChapter: (chapter: Chapter) => void;
  onSaveVersion: () => void;
  onSetSaveState: (state: SaveState) => void;
  onSetSelectedText: (text: string) => void;
  projectType: string;
}) {
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  function captureSelection() {
    const input = editorRef.current;
    if (!input) return;
    onSetSelectedText(input.value.slice(input.selectionStart, input.selectionEnd));
  }

  const statusLabel = STATUS_LABELS[chapter.status] ?? "未开始";
  const isThesis = projectType === "thesis";

  return (
    <div className="flex-1 min-w-0 bg-ink-100 overflow-y-auto">
      <div className="mx-auto my-6 max-w-[210mm] bg-white shadow-soft rounded-sm">
        {/* Paper header */}
        <div className="px-16 pt-12 pb-4">
          <input
            className="w-full text-2xl font-semibold text-center border-none outline-none bg-transparent text-ink-950 placeholder:text-ink-300"
            value={chapter.title}
            onChange={(e) => {
              onSetSaveState("未保存");
              onUpdateChapter({ ...chapter, title: e.target.value });
            }}
            placeholder={isThesis ? "输入节标题..." : "输入章节标题..."}
          />
          <div className="mt-2 flex items-center justify-center gap-4 text-xs text-ink-500">
            <span>
              {isThesis ? `第 ${chapter.index} 节` : `第 ${chapter.index} 章`}
            </span>
            <span>{chapter.wordCount.toLocaleString()} 字</span>
            <span>{statusLabel}</span>
            <SaveBadge state={saveState} />
            <button
              onClick={onSaveVersion}
              className="inline-flex items-center gap-1 text-teal-700 hover:underline"
            >
              <Save className="h-3 w-3" />
              保存版本
            </button>
          </div>
        </div>

        {/* Editor area */}
        <div className="px-16 pb-16">
          <textarea
            ref={editorRef}
            className="w-full min-h-[600px] resize-none border-none outline-none text-base leading-8 text-ink-950 bg-transparent placeholder:text-ink-300"
            value={chapter.content}
            onSelect={captureSelection}
            onMouseUp={captureSelection}
            onKeyUp={captureSelection}
            onChange={(e) => {
              onSetSaveState("未保存");
              onUpdateChapter({
                ...chapter,
                content: e.target.value,
                wordCount: countChineseWords(e.target.value),
              });
            }}
            placeholder={isThesis ? "开始写论文正文..." : "开始写章节正文..."}
          />
        </div>
      </div>

      {/* Bottom spacer for comfortable scrolling */}
      <div className="h-16" />
    </div>
  );
}

function SaveBadge({ state }: { state: SaveState }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px]",
        state === "已保存" && "bg-teal-50 text-teal-700",
        state === "保存中" && "bg-amber-50 text-amber-700",
        state === "保存失败" && "bg-red-50 text-red-700",
        state === "未保存" && "bg-ink-100 text-ink-700",
      )}
    >
      {state}
    </span>
  );
}
