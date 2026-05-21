import { prisma } from "@/lib/db";
import { ProjectList } from "@/components/ProjectList";

type ProjectRow = {
  id: string;
  title: string;
  genre: string;
  premise: string;
  updatedAt: Date;
  chapters: { wordCount: number; status: string }[];
};

export default async function HomePage() {
  const projects = (await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: { chapters: true },
  })) as ProjectRow[];
  return (
    <ProjectList
      projects={projects.map((project) => ({
        ...project,
        updatedAt: project.updatedAt.toISOString(),
      }))}
    />
  );
}
