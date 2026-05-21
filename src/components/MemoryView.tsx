"use client";

import { useCallback, useEffect, useState } from "react";
import type { ConversationSummary } from "@prisma/client";
import { Brain, Loader2, RefreshCw, Save, Check, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { summaryTypeLabels, SUMMARY_TYPES, type SummaryType } from "@/lib/ai/memory";

type MemoryMap = Record<string, ConversationSummary>;

export function MemoryView({ project }: { project: { id: string; projectType: string } }) {
  const [memories, setMemories] = useState<MemoryMap>({});
  const [activeType, setActiveType] = useState<SummaryType>("project_overview");
  const [loading, setLoading] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editingContent, setEditingContent] = useState("");
  const [shouldPrompt, setShouldPrompt] = useState(false);
  const [messageCount, setMessageCount] = useState(0);

  const visibleTypes: SummaryType[] = project.projectType === "thesis"
    ? [...SUMMARY_TYPES]
    : [...SUMMARY_TYPES.filter((t) => t !== "thesis_logic")];

  const fetchMemories = useCallback(async () => {
    try {
      const response = await fetch(`/api/projects/${project.id}/memory`);
      const data = await response.json();
      if (response.ok) {
        const map: MemoryMap = {};
        for (const m of data.summaries) {
          const key = m.summaryType;
          if (!map[key] || m.version > map[key].version) {
            map[key] = m;
          }
        }
        setMemories(map);
        setShouldPrompt(data.shouldPrompt);
        setMessageCount(data.messageCount);
      }
    } catch {
      // silent
    }
  }, [project.id]);

  useEffect(() => {
    fetchMemories();
  }, [fetchMemories]);

  useEffect(() => {
    const current = memories[activeType];
    setEditingContent(current?.content ?? "");
  }, [activeType, memories]);

  async function handleAction(action: string, summaryType?: string) {
    setLoading(action);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/projects/${project.id}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, summaryType }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "操作失败");
      if (data.result) {
        if (typeof data.result === "string") {
          setMessage("总结完成，请选择分类查看或保存。");
        } else if (Array.isArray(data.results)) {
          setMessage(`已生成 ${data.results.length} 项项目记忆。`);
          await fetchMemories();
        } else if (data.result.content) {
          setMessage("总结完成。");
          await fetchMemories();
        }
      }
      if (data.results) {
        await fetchMemories();
      }
      await fetchMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setLoading("");
    }
  }

  async function saveManualEdit() {
    if (!activeType) return;
    setLoading("save");
    setError("");
    try {
      const response = await fetch(`/api/projects/${project.id}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          summaryType: activeType,
          title: summaryTypeLabels[activeType],
          content: editingContent,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "保存失败");
      setMessage("已保存。");
      await fetchMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setLoading("");
    }
  }

  async function toggleActive() {
    const current = memories[activeType];
    if (!current) return;
    try {
      const response = await fetch(`/api/projects/${project.id}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggleActive",
          summaryId: current.id,
          isActive: !current.isActive,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "操作失败");
      await fetchMemories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    }
  }

  const current = memories[activeType];

  return (
    <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      {/* Left sidebar */}
      <aside className="rounded-md border border-ink-200 bg-white">
        <div className="border-b border-ink-200 px-4 py-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Brain className="h-4 w-4" />
            项目记忆
          </h2>
          {messageCount > 0 && (
            <p className="mt-1 text-xs text-ink-500">共 {messageCount} 条对话记录</p>
          )}
        </div>

        {shouldPrompt && (
          <div className="mx-3 mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div>
              <p className="font-medium">建议更新项目记忆</p>
              <p className="mt-0.5">检测到新的写作对话较多，点击下方按钮更新。</p>
            </div>
          </div>
        )}

        <div className="scrollbar-thin max-h-[calc(100vh-280px)] overflow-y-auto p-2">
          {visibleTypes.map((type) => {
            const mem = memories[type];
            const label = summaryTypeLabels[type];
            return (
              <button
                key={type}
                onClick={() => setActiveType(type)}
                className={cn(
                  "mb-1 w-full rounded-md px-3 py-2 text-left text-sm transition",
                  activeType === type
                    ? "bg-ink-950 text-white"
                    : "text-ink-700 hover:bg-ink-50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium truncate">{label}</span>
                  {mem && !mem.isActive && (
                    <span className="shrink-0 rounded bg-ink-200 px-1.5 py-0.5 text-[10px] text-ink-600">已停用</span>
                  )}
                </div>
                {mem && (
                  <div className={cn("mt-0.5 truncate text-xs", activeType === type ? "text-ink-200" : "text-ink-500")}>
                    v{mem.version} · {new Date(mem.updatedAt).toLocaleDateString("zh-CN")}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="border-t border-ink-200 p-3 space-y-2">
          <button
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-ink-950 text-sm text-white disabled:opacity-50"
            disabled={Boolean(loading)}
            onClick={() => handleAction("summarizeRecent")}
          >
            {loading === "summarizeRecent" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            总结最近对话
          </button>
          <button
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-ink-200 text-sm hover:bg-ink-50 disabled:opacity-50"
            disabled={Boolean(loading)}
            onClick={() => handleAction("summarizeFull")}
          >
            {loading === "summarizeFull" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            总结全部历史
          </button>
          <button
            className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-ink-200 text-sm hover:bg-ink-50 disabled:opacity-50"
            disabled={Boolean(loading)}
            onClick={() => handleAction("generateOne", activeType)}
          >
            {loading === "generateOne" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Brain className="h-3.5 w-3.5" />}
            重新生成此项
          </button>
          <button
            className="flex h-8 w-full items-center justify-center gap-2 rounded-md border border-ink-200 text-xs hover:bg-ink-50 disabled:opacity-50"
            disabled={Boolean(loading)}
            onClick={() => handleAction("generateAll")}
          >
            重新生成全部记忆
          </button>
        </div>
      </aside>

      {/* Right content */}
      <div className="rounded-md border border-ink-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-ink-950">
              {summaryTypeLabels[activeType]}
            </h3>
            {current && (
              <span className={cn("rounded px-2 py-0.5 text-xs", current.isActive ? "bg-teal-50 text-teal-700" : "bg-ink-100 text-ink-500")}>
                {current.isActive ? "已启用" : "已停用"}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {current && (
              <button
                className="h-8 rounded-md border border-ink-200 px-3 text-xs hover:bg-ink-50"
                onClick={toggleActive}
              >
                {current.isActive ? "停用此项" : "启用此项"}
              </button>
            )}
            <button
              className="flex h-8 items-center gap-1 rounded-md bg-teal-700 px-3 text-xs text-white disabled:opacity-50"
              disabled={loading === "save"}
              onClick={saveManualEdit}
            >
              {loading === "save" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
              保存编辑
            </button>
          </div>
        </div>

        {message && (
          <div className="mx-5 mt-4 flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-700">
            <Check className="h-4 w-4" />
            {message}
          </div>
        )}
        {error && (
          <div className="mx-5 mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="p-5">
          {current ? (
            <textarea
              className="min-h-[520px] w-full rounded-md border border-ink-200 p-4 text-sm leading-6 resize-y"
              value={editingContent}
              onChange={(e) => setEditingContent(e.target.value)}
            />
          ) : (
            <div className="flex min-h-[400px] flex-col items-center justify-center text-center">
              <Brain className="mb-3 h-12 w-12 text-ink-300" />
              <p className="text-sm text-ink-500">暂无此项项目记忆</p>
              <p className="mt-1 text-xs text-ink-400">点击左侧&ldquo;重新生成此项&rdquo;或&ldquo;总结最近对话&rdquo;来创建</p>
            </div>
          )}

          {current && (
            <div className="mt-3 text-xs text-ink-500">
              版本 {current.version} · 最后更新 {new Date(current.updatedAt).toLocaleString("zh-CN")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
