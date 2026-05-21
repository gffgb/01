"use client";

import { BarChart3, BookOpen, Boxes, Brain, Download, FileText, FlaskConical, GitCompare, ListChecks, ListTree, PenLine, Settings, Users, Waypoints } from "lucide-react";
import { cn } from "@/lib/utils";

export const sections = [
  { id: "draft", label: "正文工作台", icon: PenLine },
  { id: "settings", label: "项目设定", icon: Settings },
  { id: "characters", label: "人物卡", icon: Users },
  { id: "world", label: "世界观", icon: Boxes },
  { id: "outline", label: "总大纲", icon: ListTree },
  { id: "chapters", label: "章节细纲", icon: BookOpen },
  { id: "foreshadowing", label: "伏笔管理", icon: Waypoints },
  { id: "research", label: "资料库", icon: FlaskConical },
  { id: "checks", label: "检验中心", icon: ListChecks },
  { id: "logs", label: "请求日志", icon: BarChart3 },
  { id: "versions", label: "版本对比", icon: GitCompare },
  { id: "aiSettings", label: "AI 设置", icon: Settings },
  { id: "memory", label: "项目记忆", icon: Brain },
  { id: "export", label: "导出", icon: Download },
] as const;

export type SectionId = (typeof sections)[number]["id"];

export function Sidebar({ active, onChange }: { active: SectionId; onChange: (id: SectionId) => void }) {
  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-ink-200 bg-white/90">
      <div className="border-b border-ink-200 px-5 py-4">
        <div className="flex items-center gap-2 text-ink-950">
          <FileText className="h-5 w-5 text-flame-600" />
          <span className="font-semibold">Writing Studio</span>
        </div>
        <p className="mt-1 text-xs text-ink-600">小说 / 论文长文写作工作台</p>
      </div>
      <nav className="scrollbar-thin flex-1 space-y-1 overflow-y-auto p-3">
        {sections.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onChange(item.id)}
              className={cn(
                "flex h-10 w-full items-center gap-3 rounded-md px-3 text-sm transition",
                active === item.id ? "bg-ink-950 text-white" : "text-ink-700 hover:bg-ink-100",
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
