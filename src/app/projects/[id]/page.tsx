import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Workbench } from "@/components/Workbench";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function ProjectWorkbenchPage({ params }: Props) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      characters: { orderBy: { updatedAt: "desc" } },
      worldItems: { orderBy: { updatedAt: "desc" } },
      outlines: { orderBy: { createdAt: "desc" } },
      chapters: { orderBy: { index: "asc" }, include: { versions: { orderBy: { createdAt: "desc" }, take: 5 } } },
      researchNotes: { orderBy: { createdAt: "desc" } },
      foreshadowings: { orderBy: { updatedAt: "desc" } },
      summaries: { orderBy: { chapterEnd: "desc" } },
      writingChecks: { orderBy: { createdAt: "desc" }, take: 100 },
      aiRequestLogs: { orderBy: { createdAt: "desc" }, take: 30 },
      conversations: { orderBy: { createdAt: "desc" }, take: 50 },
      memorySummaries: { orderBy: { updatedAt: "desc" } },
    },
  });

  if (!project) {
    notFound();
  }

  return <Workbench initialProject={project} />;
}
