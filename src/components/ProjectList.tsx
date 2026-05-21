"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderOpen, Plus, Trash2 } from "lucide-react";

type ProjectCard = {
  id: string;
  title: string;
  genre: string;
  premise: string;
  updatedAt: Date | string;
  chapters: { wordCount: number; status: string }[];
};

export function ProjectList({ projects }: { projects: ProjectCard[] }) {
  const router = useRouter();

  async function remove(id: string) {
    if (!confirm("确定删除这个项目？该操作会删除章节、资料库和版本记录。")) return;
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="mb-8 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-teal-700">AI 小说写作工作台</p>
          <h1 className="mt-1 text-4xl font-semibold tracking-normal text-ink-950">项目列表</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-600">创建小说项目、管理人物设定、生成大纲与章节正文，并把每次 AI 输出保存成可追溯版本。</p>
        </div>
        <Link href="/projects/new" className="inline-flex h-10 items-center gap-2 rounded-md bg-ink-950 px-4 text-sm font-medium text-white">
          <Plus className="h-4 w-4" />
          新建项目
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((project) => {
          const words = project.chapters.reduce((sum, chapter) => sum + chapter.wordCount, 0);
          const drafted = project.chapters.filter((chapter) => chapter.status !== "planned").length;
          return (
            <article key={project.id} className="rounded-md border border-ink-200 bg-white p-5 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-teal-700">{project.genre}</div>
                  <h2 className="mt-1 text-xl font-semibold text-ink-950">{project.title}</h2>
                </div>
                <button onClick={() => remove(project.id)} className="rounded-md p-2 text-ink-500 hover:bg-red-50 hover:text-red-600" title="删除项目">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 line-clamp-3 min-h-16 text-sm leading-6 text-ink-600">{project.premise || "还没有填写梗概。"}</p>
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-md bg-ink-50 p-3 text-center text-sm">
                <div><div className="font-semibold">{project.chapters.length}</div><div className="text-xs text-ink-600">章节</div></div>
                <div><div className="font-semibold">{drafted}</div><div className="text-xs text-ink-600">已写</div></div>
                <div><div className="font-semibold">{words}</div><div className="text-xs text-ink-600">字数</div></div>
              </div>
              <Link href={`/projects/${project.id}`} className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-ink-200 bg-white text-sm font-medium hover:bg-ink-50">
                <FolderOpen className="h-4 w-4" />
                打开工作台
              </Link>
            </article>
          );
        })}
      </div>
      {!projects.length ? <div className="rounded-md border border-dashed border-ink-200 bg-white p-10 text-center text-ink-600">还没有小说项目，先创建一个故事地基。</div> : null}
    </main>
  );
}
