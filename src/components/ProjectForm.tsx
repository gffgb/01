"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import type { ProjectFormInput } from "@/types";

const genres = ["玄幻", "都市", "科幻", "悬疑", "历史", "仙侠", "末日", "轻小说", "奇幻", "现实"];

const defaults: ProjectFormInput = {
  title: "",
  projectType: "novel",
  genre: "玄幻",
  targetAudience: "喜欢强剧情、强情绪推进的中文网文读者",
  premise: "",
  protagonist: "",
  antagonist: "",
  worldSetting: "",
  coreConflict: "",
  tone: "热血、悬疑、带爽点",
  styleGuide: "节奏明确，画面感强，对话自然",
  volumeCount: 3,
  chapterCount: 60,
  wordsPerChapter: 2000,
  dailyWordTarget: 3000,
};

export function ProjectForm() {
  const router = useRouter();
  const [form, setForm] = useState(defaults);
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);

  function update<K extends keyof ProjectFormInput>(key: K, value: ProjectFormInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit() {
    setSaving(true);
    setStatus("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "创建失败");
      router.push(`/projects/${data.project.id}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "创建失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-sm text-teal-700">新建小说项目</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-normal text-ink-950">搭建故事地基</h1>
        </div>
        <button onClick={submit} disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-md bg-ink-950 px-4 text-sm font-medium text-white disabled:opacity-60">
          <Save className="h-4 w-4" />
          {saving ? "创建中" : "创建项目"}
        </button>
      </div>
      {status ? <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{status}</div> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="小说标题" value={form.title} onChange={(v) => update("title", v)} />
        <label className="block">
          <span className="text-sm font-medium text-ink-600">项目类型</span>
          <select className="mt-1 h-10 w-full rounded-md border border-ink-200 bg-white px-3" value={form.projectType ?? "novel"} onChange={(e) => update("projectType", e.target.value as "novel" | "thesis")}>
            <option value="novel">小说</option>
            <option value="thesis">论文</option>
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink-600">类型</span>
          <select className="mt-1 h-10 w-full rounded-md border border-ink-200 bg-white px-3" value={form.genre} onChange={(e) => update("genre", e.target.value)}>
            {genres.map((genre) => <option key={genre}>{genre}</option>)}
          </select>
        </label>
        <Field label="目标读者" value={form.targetAudience} onChange={(v) => update("targetAudience", v)} />
        <Field label="情绪基调" value={form.tone} onChange={(v) => update("tone", v)} />
        <Area label="故事一句话梗概" value={form.premise} onChange={(v) => update("premise", v)} />
        <Area label="主角设定" value={form.protagonist} onChange={(v) => update("protagonist", v)} />
        <Area label="反派设定" value={form.antagonist} onChange={(v) => update("antagonist", v)} />
        <Area label="世界观设定" value={form.worldSetting} onChange={(v) => update("worldSetting", v)} />
        <Area label="核心冲突" value={form.coreConflict} onChange={(v) => update("coreConflict", v)} />
        <Area label="文风要求" value={form.styleGuide} onChange={(v) => update("styleGuide", v)} />
        <NumberField label="预计卷数" value={form.volumeCount} onChange={(v) => update("volumeCount", v)} />
        <NumberField label="预计章节数" value={form.chapterCount} onChange={(v) => update("chapterCount", v)} />
        <NumberField label="每章目标字数" value={form.wordsPerChapter} onChange={(v) => update("wordsPerChapter", v)} />
        <NumberField label="每日字数目标" value={form.dailyWordTarget ?? 3000} onChange={(v) => update("dailyWordTarget", v)} />
      </div>
    </div>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink-600">{label}</span>
      <input className="mt-1 h-10 w-full rounded-md border border-ink-200 bg-white px-3" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Area({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink-600">{label}</span>
      <textarea className="mt-1 min-h-28 w-full rounded-md border border-ink-200 bg-white p-3" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-ink-600">{label}</span>
      <input type="number" className="mt-1 h-10 w-full rounded-md border border-ink-200 bg-white px-3" value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
