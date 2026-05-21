"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { AIRequestLog, Character, Chapter, ChapterVersion, ConversationMessage, ConversationSummary, Foreshadowing, Outline, Project, ProjectSummary, ResearchNote, WorldItem, WritingCheck } from "@prisma/client";
import { ArrowLeft, Check, Download, Loader2, Save, Search } from "lucide-react";
import { AIActionButton } from "./AIActionButton";
import { Sidebar, type SectionId } from "./Sidebar";
import { MemoryView } from "./MemoryView";
import { WordStyleWritingDesk } from "./editor/WordStyleWritingDesk";
import { cn, countChineseWords } from "@/lib/utils";

type FullChapter = Chapter & { versions: ChapterVersion[] };
type FullProject = Project & {
  characters: Character[];
  worldItems: WorldItem[];
  outlines: Outline[];
  chapters: FullChapter[];
  researchNotes: ResearchNote[];
  foreshadowings: Foreshadowing[];
  summaries: ProjectSummary[];
  writingChecks: WritingCheck[];
  aiRequestLogs: AIRequestLog[];
  conversations: ConversationMessage[];
  memorySummaries: ConversationSummary[];
};

type SaveState = "未保存" | "保存中" | "已保存" | "保存失败";

type PublicAIConfig = {
  id: string;
  name: string;
  providerType: string;
  baseUrl: string;
  model: string;
  temperature: number;
  maxTokens: number;
  enableWebSearch: boolean;
  enablePromptCache: boolean;
  promptCacheKey: string;
  isDefault: boolean;
  isActive: boolean;
  hasApiKey: boolean;
};

type AIConfigForm = Omit<PublicAIConfig, "id" | "hasApiKey"> & { apiKey: string };

const defaultConfigForm: AIConfigForm = {
  name: "DeepSeek",
  providerType: "openai-compatible",
  baseUrl: "https://api.deepseek.com",
  apiKey: "",
  model: "deepseek-v4-pro",
  temperature: 0.7,
  maxTokens: 4096,
  enableWebSearch: false,
  enablePromptCache: false,
  promptCacheKey: "",
  isDefault: false,
  isActive: false,
};

export function Workbench({ initialProject }: { initialProject: FullProject }) {
  const [project, setProject] = useState(initialProject);
  const [active, setActive] = useState<SectionId>("draft");
  const [selectedChapterId, setSelectedChapterId] = useState(project.chapters[0]?.id ?? "");
  const [loading, setLoading] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [aiOutput, setAiOutput] = useState("");

  const selectedChapter = project.chapters.find((chapter) => chapter.id === selectedChapterId) ?? project.chapters[0];
  const mainOutline = project.outlines.find((outline) => outline.type === "main" && outline.isActive);

  const stats = useMemo(() => {
    const words = project.chapters.reduce((sum, chapter) => sum + chapter.wordCount, 0);
    const target = project.chapterCount * project.wordsPerChapter;
    return { words, target, done: target ? Math.min(100, Math.round((words / target) * 100)) : 0 };
  }, [project]);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/projects/${project.id}`);
    const data = await response.json();
    if (response.ok) {
      setProject(data.project);
    }
  }, [project.id]);

  async function callAI(action: string, payload: Record<string, unknown> = {}) {
    setLoading(action);
    setError("");
    setMessage("");
    setAiOutput("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, projectId: project.id, ...payload }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "AI 请求失败");
      const resultText = typeof data.result === "string" ? data.result : data.result?.content;
      if (resultText) setAiOutput(resultText);
      setMessage("AI 操作已完成并保存。");
      await refresh();
      return data.result;
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI 请求失败");
    } finally {
      setLoading("");
    }
  }

  async function createResource(path: string, body: Record<string, unknown>) {
    setLoading(path);
    setError("");
    try {
      const response = await fetch(`/api/projects/${project.id}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "保存失败");
      setMessage("已保存。");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setLoading("");
    }
  }

  async function saveChapter(chapter: Chapter, createVersion = false) {
    const response = await fetch(`/api/chapters/${chapter.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: chapter.title,
        summary: chapter.summary,
        detailedOutline: chapter.detailedOutline,
        content: chapter.content,
        status: chapter.status,
        createVersion,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "保存失败");
    setProject((current) => ({
      ...current,
      chapters: current.chapters.map((item) => (item.id === chapter.id ? { ...item, ...data.chapter } : item)),
    }));
    return data.chapter as Chapter;
  }

  function updateChapter(chapter: Chapter) {
    setProject((current) => ({
      ...current,
      chapters: current.chapters.map((item) => (item.id === chapter.id ? { ...item, ...chapter, wordCount: countChineseWords(chapter.content) } : item)),
    }));
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar active={active} onChange={setActive} />
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-ink-200 bg-white/90 px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Link href="/" className="inline-flex items-center gap-1 text-xs text-ink-600 hover:text-ink-950"><ArrowLeft className="h-3.5 w-3.5" />项目列表</Link>
              <h1 className="mt-1 text-2xl font-semibold text-ink-950">{project.title}</h1>
              <p className="text-sm text-ink-600">{project.projectType === "thesis" ? "论文" : "小说"} · {project.genre} · {project.tone}</p>
            </div>
            <div className="grid min-w-72 grid-cols-3 gap-2 rounded-md border border-ink-200 bg-ink-50 p-3 text-center">
              <Stat label="已写字数" value={stats.words.toLocaleString()} />
              <Stat label="完结度" value={`${stats.done}%`} />
              <Stat label="章节" value={`${project.chapters.length}/${project.chapterCount}`} />
            </div>
          </div>
          {message ? <Toast tone="success" text={message} /> : null}
          {error ? <Toast tone="error" text={error} /> : null}
        </header>
        <section className="scrollbar-thin flex-1 overflow-y-auto p-5">
          {active === "draft" ? (
            <WordStyleWritingDesk
              project={project}
              chapter={selectedChapter}
              selectedChapterId={selectedChapterId}
              onSelectChapter={setSelectedChapterId}
              onUpdateChapter={updateChapter}
              onSaveChapter={saveChapter}
              onAI={callAI}
              loading={loading}
              aiOutput={aiOutput}
            />
          ) : null}
          {active === "settings" ? <SettingsView project={project} onProjectChange={setProject} /> : null}
          {active === "characters" ? <CharactersView project={project} onCreate={(body) => createResource("characters", body)} loading={loading} onAI={(instruction) => callAI("generateCharacterCard", { instruction })} /> : null}
          {active === "world" ? <WorldView project={project} onCreate={(body) => createResource("world", body)} loading={loading} onAI={(instruction) => callAI("generateWorldSetting", { instruction })} /> : null}
          {active === "outline" ? <OutlineView outline={mainOutline} loading={loading} onGenerate={() => callAI("generateMainOutline")} /> : null}
          {active === "chapters" ? <ChapterOutlineView outlines={project.outlines.filter((outline) => outline.type === "chapter")} chapters={project.chapters} loading={loading} onGenerate={(count) => callAI("generateChapterOutlines", { count })} /> : null}
          {active === "foreshadowing" ? <ForeshadowingView items={project.foreshadowings} loading={loading} onCreate={(body) => createResource("foreshadowing", body)} /> : null}
          {active === "research" ? <ResearchLibrary project={project} onAI={callAI} loading={loading} /> : null}
          {active === "checks" ? <CheckCenter project={project} selectedChapter={selectedChapter} onAI={callAI} loading={loading} /> : null}
          {active === "logs" ? <RequestLogs logs={project.aiRequestLogs} /> : null}
          {active === "versions" ? <VersionView chapters={project.chapters} /> : null}
          {active === "aiSettings" ? <AISettingsManager /> : null}
          {active === "memory" ? <MemoryView project={project} /> : null}
          {active === "export" ? <ExportView projectId={project.id} /> : null}
        </section>
      </main>
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function WritingDesk({
  project,
  chapter,
  selectedChapterId,
  onSelectChapter,
  onUpdateChapter,
  onSaveChapter,
  onAI,
  loading,
  aiOutput,
}: {
  project: FullProject;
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
  const [style, setStyle] = useState("电影感");
  const [useResearch, setUseResearch] = useState(true);
  const editorRef = useRef<HTMLTextAreaElement | null>(null);

  useDebouncedEffect(
    () => {
      if (!chapter) return;
      setSaveState("保存中");
      onSaveChapter(chapter, false)
        .then(() => setSaveState("已保存"))
        .catch(() => setSaveState("保存失败"));
    },
    [chapter?.id, chapter?.title, chapter?.summary, chapter?.detailedOutline, chapter?.content, chapter?.status],
    1000,
  );

  if (!chapter) {
    return <Panel title="正文工作台"><p className="text-sm text-ink-600">请先生成章节细纲。</p></Panel>;
  }

  const actions = project.projectType === "thesis" ? thesisActions : novelActions;

  function captureSelection() {
    const input = editorRef.current;
    if (!input) return;
    setSelectedText(input.value.slice(input.selectionStart, input.selectionEnd));
  }

  function locateText(text: string) {
    const input = editorRef.current;
    if (!input || !text) return;
    const index = input.value.indexOf(text);
    if (index >= 0) {
      input.focus();
      input.setSelectionRange(index, index + text.length);
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-145px)] gap-4 xl:grid-cols-[250px_minmax(0,1fr)_360px]">
      <aside className="rounded-md border border-ink-200 bg-white">
        <div className="border-b border-ink-200 px-4 py-3 text-sm font-semibold">章节目录</div>
        <div className="scrollbar-thin max-h-[calc(100vh-210px)] overflow-y-auto p-2">
          {project.chapters.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectChapter(item.id)}
              className={cn("mb-2 w-full rounded-md border p-3 text-left text-sm transition", selectedChapterId === item.id ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white hover:bg-ink-50")}
            >
              <div className="font-medium">第 {item.index} 章 {item.title}</div>
              <div className={cn("mt-1 text-xs", selectedChapterId === item.id ? "text-ink-100" : "text-ink-600")}>{statusLabel(item)} · {item.wordCount} 字</div>
            </button>
          ))}
        </div>
      </aside>

      <section className="flex min-w-0 flex-col rounded-md border border-ink-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-200 px-4 py-3">
          <input
            className="h-10 min-w-0 flex-1 rounded-md border border-ink-200 px-3 text-lg font-medium"
            value={chapter.title}
            onChange={(event) => {
              setSaveState("未保存");
              onUpdateChapter({ ...chapter, title: event.target.value });
            }}
          />
          <span className="text-sm text-ink-600">{chapter.wordCount} 字</span>
          <SaveBadge state={saveState} />
          <button
            className="inline-flex h-9 items-center gap-2 rounded-md bg-teal-700 px-3 text-sm font-medium text-white"
            onClick={() => {
              setSaveState("保存中");
              onSaveChapter(chapter, true).then(() => setSaveState("已保存")).catch(() => setSaveState("保存失败"));
            }}
          >
            <Save className="h-4 w-4" />保存版本
          </button>
        </div>
        <textarea
          ref={editorRef}
          className="scrollbar-thin min-h-[560px] flex-1 resize-none border-0 p-5 text-base leading-8"
          value={chapter.content}
          onSelect={captureSelection}
          onChange={(event) => {
            setSaveState("未保存");
            onUpdateChapter({ ...chapter, content: event.target.value });
          }}
          placeholder={project.projectType === "thesis" ? "在这里写论文正文..." : "在这里写章节正文..."}
        />
      </section>

      <aside className="scrollbar-thin max-h-[calc(100vh-145px)] overflow-y-auto rounded-md border border-ink-200 bg-white">
        <div className="border-b border-ink-200 px-4 py-3">
          <div className="font-semibold">AI 辅助面板</div>
          <div className="mt-2 flex items-center gap-3 text-xs text-ink-600">
            <label className="inline-flex items-center gap-1"><input type="checkbox" checked={useResearch} onChange={(e) => setUseResearch(e.target.checked)} />使用资料库</label>
            <span>选区：{selectedText ? `${countChineseWords(selectedText)} 字` : "无"}</span>
          </div>
        </div>
        <div className="space-y-4 p-4">
          <FieldBlock title="本章细纲">
            <textarea
              className="min-h-36 w-full rounded-md border border-ink-200 p-3 text-sm"
              value={chapter.detailedOutline}
              onChange={(event) => {
                setSaveState("未保存");
                onUpdateChapter({ ...chapter, detailedOutline: event.target.value });
              }}
            />
          </FieldBlock>
          <FieldBlock title="本章摘要">
            <textarea
              className="min-h-24 w-full rounded-md border border-ink-200 p-3 text-sm"
              value={chapter.summary}
              onChange={(event) => {
                setSaveState("未保存");
                onUpdateChapter({ ...chapter, summary: event.target.value });
              }}
            />
          </FieldBlock>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" className="h-9 rounded-md border border-ink-200 px-2 text-sm" value={targetWords} onChange={(e) => setTargetWords(Number(e.target.value))} />
            <select className="h-9 rounded-md border border-ink-200 px-2 text-sm" value={style} onChange={(e) => setStyle(e.target.value)}>
              {["爽文", "细腻", "电影感", "幽默", "压抑", "热血", "悬疑", "学术严谨"].map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <AIActionButton label="生成细纲" loading={loading === "generateSingleChapterOutline"} onClick={() => onAI("generateSingleChapterOutline", { chapterId: chapter.id })} />
            <AIActionButton label="生成正文" loading={loading === "generateChapterDraft"} onClick={() => onAI("generateChapterDraft", { chapterId: chapter.id, targetWords, style, pov: "第三人称", useResearch })} />
            <AIActionButton label="更新摘要" variant="secondary" loading={loading === "updateChapterSummary"} onClick={() => onAI("updateChapterSummary", { chapterId: chapter.id })} />
            <AIActionButton label="下一章建议" variant="secondary" loading={loading === "nextChapterSuggestion"} onClick={() => onAI("nextChapterSuggestion", { chapterId: chapter.id })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {actions.map((action) => (
              <button
                key={action}
                disabled={Boolean(loading)}
                className="min-h-9 rounded-md border border-ink-200 bg-white px-2 py-1 text-xs hover:bg-ink-50 disabled:opacity-50"
                onClick={() => onAI(action.includes("检查") ? "runWritingCheck" : "chapterAction", { chapterId: chapter.id, mode: action, selectedText, useResearch, checkType: action })}
              >
                {action}
              </button>
            ))}
          </div>
          <ResearchInline project={project} chapter={chapter} onAI={onAI} loading={loading} selectedText={selectedText} useResearch={useResearch} />
          <ChecksInline checks={project.writingChecks.filter((check) => check.chapterId === chapter.id)} onLocate={locateText} />
          <RequestLogs logs={project.aiRequestLogs.slice(0, 5)} compact />
          {aiOutput ? <FieldBlock title="AI 返回"><pre className="whitespace-pre-wrap rounded-md bg-ink-50 p-3 text-xs leading-5">{aiOutput}</pre></FieldBlock> : null}
        </div>
      </aside>
    </div>
  );
}

const novelActions = ["续写当前正文", "重写本章正文", "润色全文", "润色选中文本", "扩写选中文本", "缩写选中文本", "增强对话", "增强画面感", "增强冲突", "增强悬念", "检查逻辑漏洞", "检查人物一致性", "检查世界观冲突", "检查前后文矛盾"];
const thesisActions = ["学术化润色", "降重改写", "逻辑检验", "公式解释", "图表解读", "参考文献占位提醒", "检查是否偏题", "检查段落衔接", "检查摘要、结论和正文是否一致"];

function AISettingsManager() {
  const [configs, setConfigs] = useState<PublicAIConfig[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState<AIConfigForm>(defaultConfigForm);
  const [status, setStatus] = useState<SaveState>("已保存");
  const [notice, setNotice] = useState("");
  const selectedConfig = configs.find((config) => config.id === selectedId);

  const loadConfigs = useCallback(async () => {
    const response = await fetch("/api/ai-configs");
    const data = await response.json();
    if (response.ok) {
      setConfigs(data.configs);
      const next = data.configs.find((config: PublicAIConfig) => config.isActive) ?? data.configs[0];
      if (next && !selectedId) {
        setSelectedId(next.id);
      }
    }
  }, [selectedId]);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  useEffect(() => {
    if (!selectedConfig) {
      setForm(defaultConfigForm);
      return;
    }
    setForm({
      name: selectedConfig.name,
      providerType: selectedConfig.providerType,
      baseUrl: selectedConfig.baseUrl,
      apiKey: "",
      model: selectedConfig.model,
      temperature: selectedConfig.temperature,
      maxTokens: selectedConfig.maxTokens,
      enableWebSearch: selectedConfig.enableWebSearch,
      enablePromptCache: selectedConfig.enablePromptCache,
      promptCacheKey: selectedConfig.promptCacheKey,
      isDefault: selectedConfig.isDefault,
      isActive: selectedConfig.isActive,
    });
    setStatus("已保存");
  }, [selectedConfig]);

  useDebouncedEffect(
    () => {
      if (!selectedId) return;
      setStatus("保存中");
      saveConfig(false).catch(() => undefined);
    },
    [form.name, form.providerType, form.baseUrl, form.apiKey, form.model, form.temperature, form.maxTokens, form.enableWebSearch, form.enablePromptCache, form.promptCacheKey, form.isDefault, form.isActive],
    1000,
  );

  async function saveConfig(showNotice = true) {
    const response = await fetch(selectedId ? `/api/ai-configs/${selectedId}` : "/api/ai-configs", {
      method: selectedId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    if (!response.ok) {
      setStatus("保存失败");
      setNotice(data.error ?? "保存失败");
      throw new Error(data.error ?? "保存失败");
    }
    setStatus("已保存");
    if (showNotice) setNotice("保存成功");
    await loadConfigs();
    setSelectedId(data.config.id);
  }

  async function testConfig() {
    if (!selectedId) {
      setNotice("请先保存配置");
      return;
    }
    setNotice("测试中...");
    const response = await fetch(`/api/ai-configs/${selectedId}/test`, { method: "POST" });
    const data = await response.json();
    setNotice(response.ok ? `测试成功：${data.result.content}` : `测试失败：${data.error}`);
  }

  async function activateConfig() {
    if (!selectedId) return;
    const response = await fetch(`/api/ai-configs/${selectedId}/activate`, { method: "POST" });
    const data = await response.json();
    setNotice(response.ok ? "已设为当前启用" : data.error ?? "启用失败");
    await loadConfigs();
  }

  async function deleteConfig() {
    if (!selectedId) return;
    const response = await fetch(`/api/ai-configs/${selectedId}`, { method: "DELETE" });
    const data = await response.json();
    setNotice(response.ok ? "已删除配置" : data.error ?? "删除失败");
    setSelectedId("");
    await loadConfigs();
  }

  function newConfig() {
    setSelectedId("");
    setForm(defaultConfigForm);
    setStatus("未保存");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Panel title="API 配置列表" action={<button className="h-9 rounded-md bg-ink-950 px-3 text-sm text-white" onClick={newConfig}>新建配置</button>}>
        <div className="space-y-2">
          {configs.map((config) => (
            <button
              key={config.id}
              onClick={() => setSelectedId(config.id)}
              className={cn("w-full rounded-md border p-3 text-left text-sm", selectedId === config.id ? "border-ink-950 bg-ink-950 text-white" : "border-ink-200 bg-white hover:bg-ink-50")}
            >
              <div className="font-medium">{config.name}</div>
              <div className="mt-1 text-xs opacity-80">{config.model}</div>
              <div className="mt-2 flex gap-1 text-xs">
                {config.isActive ? <Badge>当前启用</Badge> : null}
                {config.isDefault ? <Badge>默认</Badge> : null}
                {config.hasApiKey ? <Badge>已保存 Key</Badge> : <Badge tone="warn">缺少 Key</Badge>}
              </div>
            </button>
          ))}
          {!configs.length ? <p className="rounded-md border border-dashed border-ink-200 p-4 text-sm text-ink-600">还没有 API 配置。</p> : null}
        </div>
      </Panel>

      <Panel
        title="配置表单"
        action={<div className="flex flex-wrap gap-2"><SaveBadge state={status} /><button className="h-9 rounded-md bg-teal-700 px-3 text-sm text-white" onClick={() => saveConfig()}>保存</button><button className="h-9 rounded-md border border-ink-200 px-3 text-sm" onClick={testConfig}>测试连接</button><button className="h-9 rounded-md border border-ink-200 px-3 text-sm" onClick={activateConfig}>设为启用</button><button className="h-9 rounded-md border border-red-200 px-3 text-sm text-red-600" onClick={deleteConfig}>删除</button></div>}
      >
        {notice ? <Toast tone={notice.includes("失败") ? "error" : "success"} text={notice} /> : null}
        <div className="grid gap-4 md:grid-cols-2">
          <Input label="配置名称" value={form.name} onChange={(value) => { setStatus("未保存"); setForm({ ...form, name: value }); }} />
          <Select label="Provider 类型" value={form.providerType} options={["openai-compatible", "openai", "anthropic", "gemini", "custom"]} onChange={(value) => { setStatus("未保存"); setForm({ ...form, providerType: value }); }} />
          <Input label="Base URL" value={form.baseUrl} onChange={(value) => { setStatus("未保存"); setForm({ ...form, baseUrl: value }); }} />
          <Input label="Model" value={form.model} onChange={(value) => { setStatus("未保存"); setForm({ ...form, model: value }); }} />
          <label className="block md:col-span-2">
            <span className="text-sm font-medium text-ink-600">API Key</span>
            <input type="password" className="mt-1 h-10 w-full rounded-md border border-ink-200 px-3" value={form.apiKey} placeholder={selectedConfig?.hasApiKey ? "已保存，重新输入可覆盖" : "请输入 API Key"} onChange={(event) => { setStatus("未保存"); setForm({ ...form, apiKey: event.target.value }); }} />
          </label>
          <Input label="Temperature" type="number" value={String(form.temperature)} onChange={(value) => { setStatus("未保存"); setForm({ ...form, temperature: Number(value) }); }} />
          <Input label="Max Tokens" type="number" value={String(form.maxTokens)} onChange={(value) => { setStatus("未保存"); setForm({ ...form, maxTokens: Number(value) }); }} />
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.enableWebSearch} onChange={(e) => { setStatus("未保存"); setForm({ ...form, enableWebSearch: e.target.checked }); }} />Enable Web Search</label>
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.enablePromptCache} onChange={(e) => { setStatus("未保存"); setForm({ ...form, enablePromptCache: e.target.checked }); }} />Enable Prompt Cache</label>
          <Input label="Prompt Cache Key" value={form.promptCacheKey} onChange={(value) => { setStatus("未保存"); setForm({ ...form, promptCacheKey: value }); }} />
          <div className="flex items-end gap-4 pb-2">
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isDefault} onChange={(e) => { setStatus("未保存"); setForm({ ...form, isDefault: e.target.checked }); }} />默认 API</label>
            <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => { setStatus("未保存"); setForm({ ...form, isActive: e.target.checked }); }} />当前启用</label>
          </div>
        </div>
      </Panel>
    </div>
  );
}

function SettingsView({ project, onProjectChange }: { project: FullProject; onProjectChange: (project: FullProject) => void }) {
  const [draft, setDraft] = useState(project);
  const [saveState, setSaveState] = useState<SaveState>("已保存");

  useDebouncedEffect(
    () => {
      setSaveState("保存中");
      fetch(`/api/projects/${project.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      })
        .then((response) => response.json().then((data) => ({ response, data })))
        .then(({ response, data }) => {
          if (!response.ok) throw new Error(data.error);
          onProjectChange({ ...project, ...data.project });
          setSaveState("已保存");
        })
        .catch(() => setSaveState("保存失败"));
    },
    [draft.projectType, draft.title, draft.genre, draft.premise, draft.targetAudience, draft.protagonist, draft.antagonist, draft.worldSetting, draft.coreConflict, draft.tone, draft.styleGuide, draft.thesisAbstract, draft.thesisDirectory, draft.thesisReferences, draft.thesisMethods, draft.thesisFindings],
    1000,
  );

  return (
    <Panel title="项目设定" action={<SaveBadge state={saveState} />}>
      <div className="grid gap-4 md:grid-cols-2">
        <Select label="项目类型" value={draft.projectType} options={["novel", "thesis"]} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, projectType: value }); }} />
        <Input label="标题" value={draft.title} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, title: value }); }} />
        <Input label="类型/方向" value={draft.genre} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, genre: value }); }} />
        <Input label="目标读者" value={draft.targetAudience} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, targetAudience: value }); }} />
        {draft.projectType === "thesis" ? (
          <>
            <Area label="论文摘要/问题意识" value={draft.thesisAbstract || draft.premise} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, thesisAbstract: value, premise: value }); }} />
            <Area label="目录" value={draft.thesisDirectory} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, thesisDirectory: value }); }} />
            <Area label="数据方法" value={draft.thesisMethods} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, thesisMethods: value }); }} />
            <Area label="参考文献要求" value={draft.thesisReferences} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, thesisReferences: value }); }} />
          </>
        ) : (
          <>
            <Area label="故事一句话梗概" value={draft.premise} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, premise: value }); }} />
            <Area label="主角设定" value={draft.protagonist} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, protagonist: value }); }} />
            <Area label="反派设定" value={draft.antagonist} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, antagonist: value }); }} />
            <Area label="世界观设定" value={draft.worldSetting} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, worldSetting: value }); }} />
            <Area label="核心冲突" value={draft.coreConflict} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, coreConflict: value }); }} />
          </>
        )}
        <Area label="文风要求" value={draft.styleGuide} onChange={(value) => { setSaveState("未保存"); setDraft({ ...draft, styleGuide: value }); }} />
      </div>
    </Panel>
  );
}

function CharactersView({ project, onCreate, loading, onAI }: { project: FullProject; onCreate: (body: Record<string, unknown>) => void; loading: string; onAI: (instruction: string) => void }) {
  const [form, setForm] = useState({ name: "", role: "", personality: "", motivation: "", ability: "", weakness: "", relationship: "", arc: "", notes: "", isLocked: false });
  const [instruction, setInstruction] = useState("");
  return <Panel title="人物卡管理" action={<AIActionButton label="AI 生成人物卡" loading={loading === "generateCharacterCard"} onClick={() => onAI(instruction || "基于项目设定补全关键人物")} />}>
    <ResourceForm form={form} setForm={setForm} fields={["name", "role", "personality", "motivation", "ability", "weakness", "relationship", "arc", "notes"]} instruction={instruction} setInstruction={setInstruction} placeholder="人物生成指令" onCreate={() => onCreate(form)} />
    <CardGrid items={project.characters.map((c) => ({ title: `${c.name} · ${c.role}`, body: `性格：${c.personality}\n动机：${c.motivation}\n能力：${c.ability}\n弱点：${c.weakness}\n关系：${c.relationship}\n成长线：${c.arc}\n${c.isLocked ? "已锁定，AI 不应修改。" : ""}` }))} />
  </Panel>;
}

function WorldView({ project, onCreate, loading, onAI }: { project: FullProject; onCreate: (body: Record<string, unknown>) => void; loading: string; onAI: (instruction: string) => void }) {
  const [form, setForm] = useState({ title: "", category: "规则", content: "", isLocked: false });
  const [instruction, setInstruction] = useState("");
  return <Panel title="世界观设定库" action={<AIActionButton label="AI 生成设定" loading={loading === "generateWorldSetting"} onClick={() => onAI(instruction || "补全关键设定")} />}>
    <ResourceForm form={form} setForm={setForm} fields={["title", "category", "content"]} instruction={instruction} setInstruction={setInstruction} placeholder="设定生成指令" onCreate={() => onCreate(form)} />
    <CardGrid items={project.worldItems.map((w) => ({ title: `${w.title} · ${w.category}`, body: `${w.content}\n${w.isLocked ? "已锁定，AI 不应修改。" : ""}` }))} />
  </Panel>;
}

function OutlineView({ outline, loading, onGenerate }: { outline?: Outline; loading: string; onGenerate: () => void }) {
  return <Panel title="总大纲" action={<AIActionButton label={outline ? "重新生成" : "生成总大纲"} loading={loading === "generateMainOutline"} onClick={onGenerate} />}>
    <textarea readOnly className="min-h-[520px] w-full rounded-md border border-ink-200 bg-ink-50 p-4 text-sm leading-6" value={outline?.content ?? "暂无总大纲。生成后会保存为新版本，旧版本保留。"} />
  </Panel>;
}

function ChapterOutlineView({ outlines, chapters, loading, onGenerate }: { outlines: Outline[]; chapters: Chapter[]; loading: string; onGenerate: (count: number) => void }) {
  const [count, setCount] = useState(10);
  const activeOutline = outlines.find((outline) => outline.isActive) ?? outlines[0];
  return <Panel title="章节细纲" action={<div className="flex items-center gap-2"><input type="number" className="h-9 w-20 rounded-md border border-ink-200 px-2" value={count} onChange={(e) => setCount(Number(e.target.value))} /><AIActionButton label="批量生成细纲" loading={loading === "generateChapterOutlines"} onClick={() => onGenerate(count)} /></div>}>
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]"><textarea readOnly className="min-h-[520px] rounded-md border border-ink-200 bg-ink-50 p-4 text-sm leading-6" value={activeOutline?.content ?? "暂无章节细纲。"} /><div className="space-y-2">{chapters.map((c) => <div key={c.id} className="rounded-md border border-ink-200 bg-white p-3 text-sm"><div className="font-medium">第 {c.index} 章 {c.title}</div><div className="text-ink-600">{statusLabel(c)} · {c.wordCount} 字</div></div>)}</div></div>
  </Panel>;
}

function ResearchLibrary({ project, onAI, loading }: { project: FullProject; onAI: (action: string, payload?: Record<string, unknown>) => Promise<unknown>; loading: string }) {
  return <Panel title="资料库"><ResearchInline project={project} onAI={onAI} loading={loading} /></Panel>;
}

function ResearchInline({ project, chapter, onAI, loading, selectedText, useResearch }: { project: FullProject; chapter?: Chapter; onAI: (action: string, payload?: Record<string, unknown>) => Promise<unknown>; loading: string; selectedText?: string; useResearch?: boolean }) {
  const [query, setQuery] = useState("");
  return <FieldBlock title="资料检索">
    <div className="mb-3 flex gap-2"><Search className="mt-2 h-4 w-4 text-ink-500" /><input className="h-9 min-w-0 flex-1 rounded-md border border-ink-200 px-3 text-sm" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="输入资料查询问题" /><AIActionButton label="查资料" loading={loading === "researchTopic"} onClick={() => onAI("researchTopic", { query, chapterId: chapter?.id })} /></div>
    <div className="space-y-2">
      {project.researchNotes.slice(0, 5).map((note) => (
        <div key={note.id} className="rounded-md border border-ink-200 bg-ink-50 p-3 text-xs leading-5">
          <div className="font-medium text-ink-950">{note.title}</div>
          <div className="mt-1 line-clamp-3 whitespace-pre-wrap text-ink-600">{note.summary}</div>
          {chapter ? <div className="mt-2 flex gap-2"><button className="rounded border border-ink-200 bg-white px-2 py-1" onClick={() => onAI("citeResearchNote", { noteId: note.id, chapterId: chapter.id })}>引用到当前章节</button><button className="rounded border border-ink-200 bg-white px-2 py-1" disabled={!selectedText || !useResearch} onClick={() => onAI("chapterAction", { chapterId: chapter.id, mode: "根据资料改写选中文本", selectedText, useResearch: true })}>根据资料改写选区</button></div> : null}
        </div>
      ))}
    </div>
  </FieldBlock>;
}

function CheckCenter({ project, selectedChapter, onAI, loading }: { project: FullProject; selectedChapter?: Chapter; onAI: (action: string, payload?: Record<string, unknown>) => Promise<unknown>; loading: string }) {
  const types = project.projectType === "thesis"
    ? ["结构完整性检查", "逻辑漏洞检查", "重复表达检查", "风格一致性检查", "章节衔接检查", "学术规范检查", "论点论据一致性检查", "数据结论一致性检查"]
    : ["结构完整性检查", "逻辑漏洞检查", "人物一致性检查", "世界观一致性检查", "时间线检查", "伏笔回收检查", "重复表达检查", "风格一致性检查", "章节衔接检查"];
  return <Panel title="检验中心" action={<div className="flex flex-wrap gap-2">{types.slice(0, 4).map((type) => <AIActionButton key={type} label={type} variant="secondary" loading={loading === "runWritingCheck"} disabled={!selectedChapter} onClick={() => selectedChapter && onAI("runWritingCheck", { chapterId: selectedChapter.id, checkType: type })} />)}</div>}>
    <div className="mb-4 flex flex-wrap gap-2">{types.slice(4).map((type) => <button key={type} className="h-8 rounded-md border border-ink-200 px-3 text-xs" disabled={!selectedChapter} onClick={() => selectedChapter && onAI("runWritingCheck", { chapterId: selectedChapter.id, checkType: type })}>{type}</button>)}</div>
    <ChecksInline checks={project.writingChecks} />
  </Panel>;
}

function ChecksInline({ checks, onLocate }: { checks: WritingCheck[]; onLocate?: (text: string) => void }) {
  return <FieldBlock title="检查结果">
    <div className="space-y-2">
      {checks.slice(0, 10).map((check) => (
        <div key={check.id} className="rounded-md border border-ink-200 p-3 text-xs leading-5">
          <div className="flex items-center justify-between gap-2"><Badge tone={check.severity === "high" ? "error" : check.severity === "low" ? "neutral" : "warn"}>{check.severity}</Badge><span className="text-ink-500">{check.checkType}</span></div>
          <div className="mt-2 font-medium text-ink-950">{check.issue}</div>
          <div className="mt-1 text-ink-700">{check.suggestion}</div>
          <div className="mt-2 flex gap-2"><button className="rounded border border-ink-200 px-2 py-1" onClick={() => onLocate?.(check.relatedText)}>定位</button><button className="rounded border border-ink-200 px-2 py-1" onClick={() => navigator.clipboard.writeText(check.suggestion)}>复制建议</button></div>
        </div>
      ))}
      {!checks.length ? <p className="text-xs text-ink-500">暂无检查结果。</p> : null}
    </div>
  </FieldBlock>;
}

function RequestLogs({ logs, compact = false }: { logs: AIRequestLog[]; compact?: boolean }) {
  return <PanelLike title={compact ? "最近请求日志" : "AI 请求日志"}>
    <div className="space-y-2">
      {logs.map((log) => {
        const rate = log.inputTokens ? Math.round((log.cachedTokens / log.inputTokens) * 100) : 0;
        return (
          <div key={log.id} className="rounded-md border border-ink-200 bg-white p-3 text-xs leading-5">
            <div className="flex items-center justify-between"><span className="font-medium">{log.taskType}</span><Badge tone={log.success ? "neutral" : "error"}>{log.success ? "成功" : "失败"}</Badge></div>
            <div className="mt-1 text-ink-600">input {log.inputTokens} / output {log.outputTokens} / cached {log.cachedTokens} / total {log.totalTokens} / {log.latencyMs}ms</div>
            <div className="text-ink-600">cache hit rate: {rate}%</div>
            {log.cachedTokens === 0 ? <div className="mt-1 rounded bg-amber-50 px-2 py-1 text-amber-700">可能是输入低于 1024 tokens、prompt 前缀不一致、请求间隔过长，或当前 API 平台不支持 prompt caching。</div> : null}
            {log.errorMessage ? <div className="mt-1 text-red-600">{log.errorMessage}</div> : null}
          </div>
        );
      })}
      {!logs.length ? <p className="text-sm text-ink-600">暂无请求日志。</p> : null}
    </div>
  </PanelLike>;
}

function ForeshadowingView({ items, loading, onCreate }: { items: Foreshadowing[]; loading: string; onCreate: (body: Record<string, unknown>) => void }) {
  const [form, setForm] = useState({ title: "", description: "", plantedChapter: 1, revealChapter: 10, payoff: "" });
  return <Panel title="伏笔管理" action={<AIActionButton label="保存伏笔" loading={loading === "foreshadowing"} onClick={() => onCreate(form)} />}>
    <div className="mb-5 grid gap-3 md:grid-cols-5"><Input label="标题" value={form.title} onChange={(v) => setForm({ ...form, title: v })} /><Input label="埋设章" type="number" value={String(form.plantedChapter)} onChange={(v) => setForm({ ...form, plantedChapter: Number(v) })} /><Input label="回收章" type="number" value={String(form.revealChapter)} onChange={(v) => setForm({ ...form, revealChapter: Number(v) })} /><div className="md:col-span-2"><Input label="回收说明" value={form.payoff} onChange={(v) => setForm({ ...form, payoff: v })} /></div><div className="md:col-span-5"><Area label="伏笔描述" value={form.description} onChange={(v) => setForm({ ...form, description: v })} /></div></div>
    <CardGrid items={items.map((f) => ({ title: `${f.title} · ${f.status}`, body: `${f.description}\n埋设：第${f.plantedChapter ?? "?"}章；回收：第${f.revealChapter ?? "?"}章\n${f.payoff}` }))} />
  </Panel>;
}

function VersionView({ chapters }: { chapters: FullChapter[] }) {
  const [chapterId, setChapterId] = useState(chapters[0]?.id ?? "");
  const chapter = chapters.find((c) => c.id === chapterId);
  const versions = chapter?.versions ?? [];
  return <Panel title="章节版本对比"><select className="mb-4 h-9 rounded-md border border-ink-200 px-2" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>{chapters.map((c) => <option key={c.id} value={c.id}>第{c.index}章 {c.title}</option>)}</select><div className="grid gap-4 lg:grid-cols-2">{versions.slice(0, 2).map((v) => <textarea key={v.id} readOnly className="min-h-[520px] rounded-md border border-ink-200 bg-ink-50 p-4 text-sm leading-6" value={`v${v.version} · ${v.type} · ${new Date(v.createdAt).toLocaleString()}\n${v.changeNote}\n\n${v.content}`} />)}</div></Panel>;
}

function ExportView({ projectId }: { projectId: string }) {
  return <Panel title="导出"><div className="flex gap-3"><a className="inline-flex h-10 items-center gap-2 rounded-md bg-ink-950 px-4 text-sm font-medium text-white" href={`/api/export/${projectId}?format=markdown`}><Download className="h-4 w-4" />导出 Markdown</a><a className="inline-flex h-10 items-center gap-2 rounded-md border border-ink-200 bg-white px-4 text-sm font-medium" href={`/api/export/${projectId}?format=txt`}><Download className="h-4 w-4" />导出 TXT</a></div></Panel>;
}

function ResourceForm<T extends Record<string, string | boolean>>({ fields, form, setForm, instruction, setInstruction, placeholder, onCreate }: { fields: Array<keyof T & string>; form: T; setForm: React.Dispatch<React.SetStateAction<T>>; instruction: string; setInstruction: (v: string) => void; placeholder: string; onCreate: () => void }) {
  return <div className="mb-5 grid gap-3 md:grid-cols-3">
    <input className="rounded-md border border-ink-200 px-3 py-2 md:col-span-2" value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder={placeholder} />
    <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(form.isLocked)} onChange={(e) => setForm((c) => ({ ...c, isLocked: e.target.checked }))} />锁定设定</label>
    {fields.map((field) => <textarea key={field} className="min-h-20 rounded-md border border-ink-200 p-3 text-sm" placeholder={field} value={String(form[field] ?? "")} onChange={(e) => setForm((c) => ({ ...c, [field]: e.target.value }))} />)}
    <button className="h-10 rounded-md bg-teal-700 px-4 text-sm font-medium text-white" onClick={onCreate}>保存</button>
  </div>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div><div className="text-lg font-semibold text-ink-950">{value}</div><div className="text-xs text-ink-600">{label}</div></div>;
}

function Panel({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <div className="rounded-md border border-ink-200 bg-white shadow-soft"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 px-5 py-4"><h2 className="text-lg font-semibold text-ink-950">{title}</h2>{action}</div><div className="p-5">{children}</div></div>;
}

function PanelLike({ title, children }: { title: string; children: React.ReactNode }) {
  return <FieldBlock title={title}>{children}</FieldBlock>;
}

function FieldBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><div className="mb-2 text-sm font-medium text-ink-950">{title}</div>{children}</div>;
}

function CardGrid({ items }: { items: { title: string; body: string }[] }) {
  return <div className="grid gap-3 md:grid-cols-2">{items.map((item, index) => <div key={`${item.title}-${index}`} className="rounded-md border border-ink-200 bg-ink-50 p-4"><h3 className="font-medium text-ink-950">{item.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink-700">{item.body}</p></div>)}</div>;
}

function Input({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <label className="block"><span className="text-sm font-medium text-ink-600">{label}</span><input type={type} className="mt-1 h-10 w-full rounded-md border border-ink-200 px-3" value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="block"><span className="text-sm font-medium text-ink-600">{label}</span><select className="mt-1 h-10 w-full rounded-md border border-ink-200 px-3" value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>;
}

function Area({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="text-sm font-medium text-ink-600">{label}</span><textarea className="mt-1 min-h-28 w-full rounded-md border border-ink-200 p-3" value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}

function Toast({ tone, text }: { tone: "success" | "error"; text: string }) {
  return <div className={cn("mt-3 rounded-md border px-3 py-2 text-sm", tone === "success" ? "border-teal-200 bg-teal-50 text-teal-700" : "border-red-200 bg-red-50 text-red-700")}>{text}</div>;
}

function Badge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "warn" | "error" }) {
  return <span className={cn("inline-flex rounded px-2 py-0.5 text-[11px]", tone === "neutral" && "bg-ink-100 text-ink-700", tone === "warn" && "bg-amber-100 text-amber-700", tone === "error" && "bg-red-100 text-red-700")}>{children}</span>;
}

function SaveBadge({ state }: { state: SaveState }) {
  return <span className={cn("inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs", state === "已保存" && "bg-teal-50 text-teal-700", state === "保存中" && "bg-amber-50 text-amber-700", state === "保存失败" && "bg-red-50 text-red-700", state === "未保存" && "bg-ink-100 text-ink-700")}>{state === "保存中" ? <Loader2 className="h-3 w-3 animate-spin" /> : state === "已保存" ? <Check className="h-3 w-3" /> : null}{state}</span>;
}

function statusLabel(chapter: Chapter) {
  if (chapter.status === "final") return "已完成";
  if (chapter.status === "polished") return "已润色";
  if (chapter.status === "drafted") return "已起草";
  if (chapter.detailedOutline || chapter.status === "outlined") return "已有细纲";
  return "未开始";
}

function useDebouncedEffect(effect: () => void, deps: React.DependencyList, delay: number) {
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = window.setTimeout(effect, delay);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
