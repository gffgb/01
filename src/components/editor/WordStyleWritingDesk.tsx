"use client";

import { useState } from "react";
import type { AIRequestLog, Chapter, ChapterVersion, ResearchNote, WritingCheck } from "@prisma/client";
import { useDebouncedEffect } from "@/lib/hooks";
import { RibbonToolbar } from "./RibbonToolbar";
import { ChapterNavigationPanel } from "./ChapterNavigationPanel";
import { EditorPanel } from "./EditorPanel";
import { AIPanel } from "./AIPanel";
import { StatusBar } from "./StatusBar";

type RibbonTabId = "file" | "home" | "insert" | "ai" | "review" | "view";
type SaveState = "未保存" | "保存中" | "已保存" | "保存失败";
type FullChapter = Chapter & { versions: ChapterVersion[] };

export function WordStyleWritingDesk({
  project,
  chapter: initialChapter,
  selectedChapterId,
  onSelectChapter,
  onUpdateChapter,
  onSaveChapter,
  onAI,
  loading,
  aiOutput,
}: {
  project: {
    id: string;
    projectType: string;
    chapters: FullChapter[];
    wordsPerChapter: number;
    researchNotes: ResearchNote[];
    writingChecks: WritingCheck[];
    aiRequestLogs: AIRequestLog[];
  };
  chapter?: FullChapter;
  selectedChapterId: string;
  onSelectChapter: (id: string) => void;
  onUpdateChapter: (chapter: Chapter) => void;
  onSaveChapter: (chapter: Chapter, createVersion?: boolean) => Promise<Chapter>;
  onAI: (action: string, payload?: Record<string, unknown>) => Promise<unknown>;
  loading: string;
  aiOutput: string;
}) {
  const [saveState, setSaveState] = useState<SaveState>("已保存");
  const [selectedText, setSelectedText] = useState("");
  const [targetWords, setTargetWords] = useState(project.wordsPerChapter);
  const [style, setStyle] = useState(project.projectType === "thesis" ? "学术严谨" : "电影感");
  const [useResearch, setUseResearch] = useState(true);
  const [memoryEnabled, setMemoryEnabled] = useState(true);
  const [ribbonTab, setRibbonTab] = useState<RibbonTabId>("home");
  const [chapterNavVisible, setChapterNavVisible] = useState(true);
  const [aiPanelVisible, setAIPanelVisible] = useState(true);
  const [darkMode, setDarkMode] = useState(false);

  const chapter = initialChapter;
  const chapters = project.chapters;

  const totalWordCount = chapters.reduce((sum, c) => sum + c.wordCount, 0);

  // Auto-save with debounce
  useDebouncedEffect(
    () => {
      if (!chapter) return;
      setSaveState("保存中");
      onSaveChapter(chapter, false)
        .then(() => setSaveState("已保存"))
        .catch(() => setSaveState("保存失败"));
    },
    [
      chapter?.id,
      chapter?.title,
      chapter?.summary,
      chapter?.detailedOutline,
      chapter?.content,
      chapter?.status,
    ],
    1000,
  );

  async function handleSaveVersion() {
    if (!chapter) return;
    setSaveState("保存中");
    try {
      await onSaveChapter(chapter, true);
      setSaveState("已保存");
    } catch {
      setSaveState("保存失败");
    }
  }

  const activeConfigName = project.aiRequestLogs?.[0]?.model ?? "AI";

  if (!chapter) {
    return (
      <div className="flex items-center justify-center min-h-[calc(100vh-145px)]">
        <div className="text-center">
          <p className="text-lg font-medium text-ink-600">请先生成章节细纲</p>
          <p className="mt-2 text-sm text-ink-500">
            在侧边栏切换到总大纲或章节细纲，使用 AI 生成大纲后再开始写作。
          </p>
        </div>
      </div>
    );
  }

  const checksForChapter = project.writingChecks.filter(
    (c) => c.chapterId === chapter.id,
  );

  return (
    <div className="flex flex-col h-[calc(100vh-145px)]">
      {/* Top: Ribbon Toolbar */}
      <RibbonToolbar
        activeTab={ribbonTab}
        onTabChange={setRibbonTab}
        projectType={project.projectType}
        onSaveChapter={() => {
          if (!chapter) return;
          setSaveState("保存中");
          onSaveChapter(chapter, false)
            .then(() => setSaveState("已保存"))
            .catch(() => setSaveState("保存失败"));
        }}
        onSaveVersion={handleSaveVersion}
        saveState={saveState}
        chapterNavVisible={chapterNavVisible}
        aiPanelVisible={aiPanelVisible}
        onToggleChapterNav={() => setChapterNavVisible(!chapterNavVisible)}
        onToggleAIPanel={() => setAIPanelVisible(!aiPanelVisible)}
        projectId={project.id}
        wordCount={chapter.wordCount}
        chapterTitle={chapter.title}
        onUpdateChapterTitle={(title) => {
          setSaveState("未保存");
          onUpdateChapter({ ...chapter, title });
        }}
        onSetSaveState={setSaveState}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
      />

      {/* Middle: Three-column layout */}
      <div className="flex flex-1 min-h-0">
        {/* Left: Chapter Navigation */}
        {chapterNavVisible && (
          <ChapterNavigationPanel
            chapters={chapters}
            selectedChapterId={selectedChapterId}
            onSelectChapter={onSelectChapter}
            projectType={project.projectType}
          />
        )}

        {/* Center: Editor */}
        <EditorPanel
          chapter={chapter}
          saveState={saveState}
          onUpdateChapter={onUpdateChapter}
          onSaveVersion={handleSaveVersion}
          onSetSaveState={setSaveState}
          onSetSelectedText={setSelectedText}
          projectType={project.projectType}
        />

        {/* Right: AI Panel */}
        {aiPanelVisible && (
          <AIPanel
            projectType={project.projectType}
            chapter={chapter}
            loading={loading}
            aiOutput={aiOutput}
            onAI={onAI}
            onUpdateChapter={onUpdateChapter}
            onSetSaveState={setSaveState}
            selectedText={selectedText}
            targetWords={targetWords}
            style={style}
            useResearch={useResearch}
            setTargetWords={setTargetWords}
            setStyle={setStyle}
            setUseResearch={setUseResearch}
            researchNotes={project.researchNotes}
            checks={checksForChapter}
            memoryEnabled={memoryEnabled}
            setMemoryEnabled={setMemoryEnabled}
          />
        )}
      </div>

      {/* Bottom: Status Bar */}
      <StatusBar
        totalWordCount={totalWordCount}
        chapterWordCount={chapter.wordCount}
        saveState={saveState}
        chapterIndex={chapter.index}
        totalChapters={chapters.length}
        chapterStatus={statusLabel(chapter)}
        modelName={activeConfigName}
      />
    </div>
  );
}

function statusLabel(chapter: Chapter & { detailedOutline?: string; status?: string }) {
  if (chapter.status === "final") return "已完成";
  if (chapter.status === "polished") return "已润色";
  if (chapter.status === "drafted") return "已起草";
  if (chapter.detailedOutline || chapter.status === "outlined") return "已有细纲";
  return "未开始";
}
