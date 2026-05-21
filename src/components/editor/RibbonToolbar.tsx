"use client";

import {
  ArrowLeft,
  Bold,
  Check,
  Download,
  Eye,
  EyeOff,
  FileText,
  Heading1,
  Heading2,
  Italic,
  ListOrdered,
  ListTree,
  Loader2,
  Minus,
  Moon,
  PanelLeft,
  PanelRight,
  PenLine,
  Plus,
  Quote,
  Save,
  Search,
  Sigma,
  Sparkles,
  Type,
  Underline,
} from "lucide-react";
import { cn } from "@/lib/utils";

type RibbonTabId = "file" | "home" | "insert" | "ai" | "review" | "view";

const TAB_LABELS: Record<RibbonTabId, string> = {
  file: "文件",
  home: "开始",
  insert: "插入",
  ai: "AI 写作",
  review: "审阅",
  view: "视图",
};

export function RibbonToolbar({
  activeTab,
  onTabChange,
  projectType,
  onSaveChapter,
  onSaveVersion,
  saveState,
  chapterNavVisible,
  aiPanelVisible,
  onToggleChapterNav,
  onToggleAIPanel,
  projectId,
  wordCount,
  chapterTitle,
  onUpdateChapterTitle,
  onSetSaveState,
  darkMode,
  onToggleDarkMode,
}: {
  activeTab: RibbonTabId;
  onTabChange: (tab: RibbonTabId) => void;
  projectType: string;
  onSaveChapter: () => void;
  onSaveVersion: () => void;
  saveState: string;
  chapterNavVisible: boolean;
  aiPanelVisible: boolean;
  onToggleChapterNav: () => void;
  onToggleAIPanel: () => void;
  projectId: string;
  wordCount: number;
  chapterTitle: string;
  onUpdateChapterTitle: (title: string) => void;
  onSetSaveState: (state: "未保存") => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}) {
  const isThesis = projectType === "thesis";

  return (
    <div className="border-b border-ink-200 bg-white select-none">
      {/* Tab buttons */}
      <div className="flex items-center border-b border-ink-200 px-2">
        <div className="flex items-center gap-1 text-xs text-ink-600 px-3 py-1.5 border-r border-ink-200 mr-1">
          <FileText className="h-3.5 w-3.5 text-flame-600" />
        </div>
        {(["file", "home", "insert", "ai", "review", "view"] as RibbonTabId[]).map(
          (tab) => (
            <button
              key={tab}
              onClick={() => onTabChange(tab)}
              className={cn(
                "px-3 py-1.5 text-xs font-medium border-b-2 transition-colors",
                activeTab === tab
                  ? "border-ink-950 text-ink-950"
                  : "border-transparent text-ink-600 hover:text-ink-950 hover:bg-ink-50",
              )}
            >
              {TAB_LABELS[tab]}
            </button>
          ),
        )}
      </div>

      {/* Tab content */}
      <div className="flex items-center h-16 px-2 gap-1">
        {activeTab === "file" && (
          <>
            <RibbonGroup>
              <RibbonButton icon={Save} label="保存" onClick={onSaveChapter} />
              <RibbonButton icon={Save} label="另存版本" onClick={onSaveVersion} />
            </RibbonGroup>
            <RibbonGroup>
              <RibbonLink icon={Download} label="导出 MD" href={`/api/export/${projectId}?format=markdown`} />
              <RibbonLink icon={Download} label="导出 TXT" href={`/api/export/${projectId}?format=txt`} />
              <RibbonSpan icon={Download} label="导出 DOCX" />
            </RibbonGroup>
            <RibbonGroup>
              <RibbonLink icon={ArrowLeft} label="项目列表" href="/" />
            </RibbonGroup>
          </>
        )}

        {activeTab === "home" && (
          <>
            <RibbonGroup>
              <RibbonSpan icon={Bold} label="加粗" />
              <RibbonSpan icon={Italic} label="斜体" />
              <RibbonSpan icon={Underline} label="下划线" />
            </RibbonGroup>
            <RibbonGroup>
              <RibbonSpan icon={Heading1} label="标题1" />
              <RibbonSpan icon={Heading2} label="标题2" />
              <RibbonSpan icon={Type} label="正文" />
            </RibbonGroup>
            <RibbonGroup>
              <RibbonSpan icon={ListOrdered} label="编号" />
              <RibbonSpan icon={ListTree} label="列表" />
              <RibbonSpan icon={Quote} label="引用" />
            </RibbonGroup>
            <RibbonGroup label="章节标题">
              <div className="flex items-center gap-1">
                <input
                  className="h-7 w-40 rounded border border-ink-200 px-2 text-xs"
                  value={chapterTitle}
                  onChange={(e) => {
                    onSetSaveState("未保存");
                    onUpdateChapterTitle(e.target.value);
                  }}
                />
              </div>
            </RibbonGroup>
            <div className="flex-1" />
            <div className="flex items-center gap-2 px-3 text-xs text-ink-500">
              <span>{wordCount.toLocaleString()} 字</span>
              <SaveBadge state={saveState as "未保存" | "保存中" | "已保存" | "保存失败"} />
            </div>
          </>
        )}

        {activeTab === "insert" && (
          <>
            <RibbonGroup>
              <RibbonSpan icon={Plus} label="插入章标题" />
              <RibbonSpan icon={Minus} label="分隔线" />
              <RibbonSpan icon={Quote} label="注释" />
            </RibbonGroup>
            <RibbonGroup>
              <RibbonSpan icon={Search} label="资料引用" />
              <RibbonSpan icon={FileText} label="图表说明" />
              <RibbonSpan icon={Sigma} label="公式占位" />
            </RibbonGroup>
          </>
        )}

        {activeTab === "ai" && (
          <>
            <RibbonGroup label="大纲">
              <RibbonSpan icon={ListTree} label="本章细纲" />
            </RibbonGroup>
            <RibbonGroup label="正文">
              <RibbonSpan icon={PenLine} label="生成正文" />
              <RibbonSpan icon={Sparkles} label="续写" />
              <RibbonSpan icon={Sparkles} label="重写" />
            </RibbonGroup>
            <RibbonGroup label={isThesis ? "改写" : "增强"}>
              <RibbonSpan icon={Sparkles} label={isThesis ? "学术化" : "润色"} />
              <RibbonSpan icon={Sparkles} label={isThesis ? "降重" : "扩写"} />
              <RibbonSpan icon={Sparkles} label="缩写" />
            </RibbonGroup>
          </>
        )}

        {activeTab === "review" && (
          <>
            <RibbonGroup label={isThesis ? "论文检查" : "情节检查"}>
              <RibbonSpan icon={Check} label="逻辑检查" />
              <RibbonSpan icon={Check} label="错别字" />
              <RibbonSpan icon={Check} label="重复表达" />
            </RibbonGroup>
            <RibbonGroup label="一致性">
              <RibbonSpan icon={Check} label={isThesis ? "论点一致性" : "人物一致性"} />
              <RibbonSpan icon={Check} label={isThesis ? "方法一致性" : "世界观一致性"} />
              <RibbonSpan icon={Check} label="参考文献" />
            </RibbonGroup>
          </>
        )}

        {activeTab === "view" && (
          <>
            <RibbonGroup>
              <RibbonButton
                icon={chapterNavVisible ? PanelLeft : EyeOff}
                label={chapterNavVisible ? "隐藏目录" : "显示目录"}
                onClick={onToggleChapterNav}
              />
              <RibbonButton
                icon={aiPanelVisible ? PanelRight : EyeOff}
                label={aiPanelVisible ? "隐藏 AI 面板" : "显示 AI 面板"}
                onClick={onToggleAIPanel}
              />
            </RibbonGroup>
            <RibbonGroup>
              <RibbonSpan icon={Eye} label="专注模式" />
              <RibbonButton
                icon={Moon}
                label={darkMode ? "亮色模式" : "暗色模式"}
                onClick={onToggleDarkMode}
              />
            </RibbonGroup>
            <RibbonGroup label="缩放">
              <span className="text-xs text-ink-600">100%</span>
            </RibbonGroup>
          </>
        )}
      </div>
    </div>
  );
}

function RibbonGroup({
  label,
  children,
}: {
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5 border-r border-ink-200 px-2 last:border-r-0 min-w-0">
      {label && <span className="text-[9px] text-ink-400">{label}</span>}
      <div className="flex items-center gap-0.5">{children}</div>
    </div>
  );
}

function RibbonButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-0.5 rounded px-2 py-1 hover:bg-ink-100 text-ink-700 min-w-[44px]"
      title={label}
    >
      <Icon className="h-4 w-4" />
      <span className="text-[9px] leading-tight text-center">{label}</span>
    </button>
  );
}

function RibbonLink({
  icon: Icon,
  label,
  href,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  href: string;
}) {
  return (
    <a
      href={href}
      className="flex flex-col items-center gap-0.5 rounded px-2 py-1 hover:bg-ink-100 text-ink-700 min-w-[44px]"
      title={label}
    >
      <Icon className="h-4 w-4" />
      <span className="text-[9px] leading-tight text-center">{label}</span>
    </a>
  );
}

function RibbonSpan({
  icon: Icon,
  label,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
}) {
  return (
    <span
      className="flex flex-col items-center gap-0.5 rounded px-2 py-1 text-ink-400 min-w-[44px] cursor-not-allowed opacity-60"
      title={`${label}（即将支持）`}
    >
      <Icon className="h-4 w-4" />
      <span className="text-[9px] leading-tight text-center">{label}</span>
    </span>
  );
}

function SaveBadge({ state }: { state: "未保存" | "保存中" | "已保存" | "保存失败" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[10px]",
        state === "已保存" && "text-teal-700",
        state === "保存中" && "text-amber-700",
        state === "保存失败" && "text-red-600",
        state === "未保存" && "text-ink-500",
      )}
    >
      {state === "保存中" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : state === "已保存" ? <Check className="h-2.5 w-2.5" /> : null}
      {state}
    </span>
  );
}
