import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ProjectForm } from "@/components/ProjectForm";

export default function NewProjectPage() {
  return (
    <>
      <div className="px-6 pt-6">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-ink-600 hover:text-ink-950">
          <ArrowLeft className="h-4 w-4" />
          返回项目列表
        </Link>
      </div>
      <ProjectForm />
    </>
  );
}
