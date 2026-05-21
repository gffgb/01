import { prisma } from "@/lib/db";
import { errorResponse } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const url = new URL(request.url);
    const format = url.searchParams.get("format") ?? "markdown";
    const project = await prisma.project.findUniqueOrThrow({
      where: { id },
      include: {
        outlines: { where: { isActive: true } },
        chapters: { orderBy: { index: "asc" } },
        researchNotes: { orderBy: { createdAt: "desc" } },
      },
    });
    const markdown = [
      `# ${project.title}`,
      `类型：${project.genre}`,
      `一句话梗概：${project.premise}`,
      "## 大纲",
      ...project.outlines.map((o: { title: string; content: string }) => `### ${o.title}\n${o.content}`),
      "## 章节正文",
      ...project.chapters.map((c: { index: number; title: string; content: string; detailedOutline: string }) => `### 第 ${c.index} 章 ${c.title}\n${c.content || c.detailedOutline}`),
      "## 资料库",
      ...project.researchNotes.map((r: { title: string; summary: string; sourceUrl: string }) => `### ${r.title}\n${r.summary}\n${r.sourceUrl}`),
    ].join("\n\n");

    const body = format === "txt" ? markdown.replace(/^#+\s*/gm, "") : markdown;
    return new Response(body, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(project.title)}.${format === "txt" ? "txt" : "md"}"`,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
