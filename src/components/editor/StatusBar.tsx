"use client";

import { Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type SaveState = "未保存" | "保存中" | "已保存" | "保存失败";

export function StatusBar({
  totalWordCount,
  chapterWordCount,
  saveState,
  chapterIndex,
  totalChapters,
  chapterStatus,
  modelName,
}: {
  totalWordCount: number;
  chapterWordCount: number;
  saveState: SaveState;
  chapterIndex: number;
  totalChapters: number;
  chapterStatus: string;
  modelName: string;
}) {
  return (
    <div className="flex items-center justify-between h-7 shrink-0 border-t border-ink-200 bg-ink-50 px-3 text-[11px] text-ink-600 select-none">
      <div className="flex items-center gap-4">
        <span>
          第 {chapterIndex}/{totalChapters} {totalChapters > 1 ? "章" : "节"} · {chapterStatus}
        </span>
        <span className="hidden sm:inline">
          本章 {chapterWordCount.toLocaleString()} 字 | 总计 {totalWordCount.toLocaleString()} 字
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1",
            saveState === "已保存" && "text-teal-700",
            saveState === "保存失败" && "text-red-600",
            saveState === "保存中" && "text-amber-700",
            saveState === "未保存" && "text-ink-500",
          )}
        >
          {saveState === "保存中" ? (
            <Loader2 className="h-2.5 w-2.5 animate-spin" />
          ) : saveState === "已保存" ? (
            <Check className="h-2.5 w-2.5" />
          ) : null}
          {saveState}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden md:inline">{modelName}</span>
        <span className="text-ink-400">100%</span>
      </div>
    </div>
  );
}
