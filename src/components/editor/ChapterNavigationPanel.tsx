"use client";

import type { Chapter, ChapterVersion } from "@prisma/client";
import { cn } from "@/lib/utils";

type NavChapter = Chapter & { versions: ChapterVersion[] };

export function ChapterNavigationPanel({
  chapters,
  selectedChapterId,
  onSelectChapter,
  projectType,
}: {
  chapters: NavChapter[];
  selectedChapterId: string;
  onSelectChapter: (id: string) => void;
  projectType: string;
}) {
  return (
    <aside className="w-60 shrink-0 border-r border-ink-200 bg-ink-50/60 overflow-y-auto">
      <div className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-500">
        {projectType === "thesis" ? "论文目录" : "章节目录"}
      </div>
      <div className="scrollbar-thin max-h-[calc(100vh-220px)] space-y-0.5 overflow-y-auto p-2">
        {chapters.map((item) => (
          <button
            key={item.id}
            onClick={() => onSelectChapter(item.id)}
            className={cn(
              "w-full rounded-md px-3 py-2 text-left text-sm transition",
              selectedChapterId === item.id
                ? "bg-ink-950 text-white"
                : "text-ink-700 hover:bg-ink-100",
            )}
          >
            <div className="font-medium truncate">
              {projectType === "thesis" ? `第 ${item.index} 节` : `第 ${item.index} 章`}{" "}
              {item.title}
            </div>
            <div
              className={cn(
                "mt-0.5 text-xs",
                selectedChapterId === item.id ? "text-ink-200" : "text-ink-500",
              )}
            >
              {statusLabel(item)} · {item.wordCount.toLocaleString()} 字
            </div>
          </button>
        ))}
        {!chapters.length && (
          <p className="px-3 py-4 text-xs text-ink-500">暂无章节，请先生成大纲。</p>
        )}
      </div>
    </aside>
  );
}

function statusLabel(chapter: Chapter & { detailedOutline?: string; status?: string }) {
  if (chapter.status === "final") return "已完成";
  if (chapter.status === "polished") return "已润色";
  if (chapter.status === "drafted") return "已起草";
  if (chapter.detailedOutline || chapter.status === "outlined") return "已有细纲";
  return "未开始";
}
