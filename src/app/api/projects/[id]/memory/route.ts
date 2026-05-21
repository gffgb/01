import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";
import {
  generateAllMemories,
  generateMemorySummary,
  summarizeFullHistory,
  summarizeRecentMessages,
  SUMMARY_TYPES,
  toggleMemoryActive,
  upsertMemorySummary,
  type SummaryType,
} from "@/lib/ai/memory";

type Props = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: Props) {
  try {
    const { id: projectId } = await params;
    const [summaries, messageCount, shouldPrompt] = await Promise.all([
      prisma.conversationSummary.findMany({
        where: { projectId },
        orderBy: [{ summaryType: "asc" }, { version: "desc" }],
      }),
      prisma.conversationMessage.count({ where: { projectId } }),
      (async () => {
        const { countMessagesSinceLastSummary } = await import("@/lib/ai/memory");
        const count = await countMessagesSinceLastSummary(projectId);
        return count > 20;
      })(),
    ]);

    return jsonResponse({ summaries, messageCount, shouldPrompt });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Props) {
  try {
    const { id: projectId } = await params;
    const body = await safeJson<{
      summaryType?: string;
      title?: string;
      content?: string;
      action?: string;
    }>(request);

    const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId } });

    if (body.action === "summarizeRecent") {
      const result = await summarizeRecentMessages(project);
      return jsonResponse({ result });
    }

    if (body.action === "summarizeFull") {
      const result = await summarizeFullHistory(project);
      return jsonResponse({ result });
    }

    if (body.action === "generateAll") {
      const results = await generateAllMemories(project);
      return jsonResponse({ results });
    }

    if (body.action === "generateOne" && body.summaryType) {
      if (!SUMMARY_TYPES.includes(body.summaryType as SummaryType)) {
        return errorResponse(new Error(`无效的 summaryType: ${body.summaryType}`), 400);
      }
      const result = await generateMemorySummary(project, body.summaryType as SummaryType);
      return jsonResponse({ result });
    }

    if (body.action === "toggleActive") {
      const { summaryId, isActive } = body as { summaryId?: string; isActive?: boolean };
      if (!summaryId) return errorResponse(new Error("缺少 summaryId"), 400);
      const result = await toggleMemoryActive(summaryId, isActive ?? true);
      return jsonResponse({ result });
    }

    if (body.action === "save" && body.summaryType && body.content) {
      const result = await upsertMemorySummary(
        projectId,
        body.summaryType,
        body.title ?? body.summaryType,
        body.content,
      );
      return jsonResponse({ result });
    }

    return errorResponse(new Error("未知操作。支持的 action: summarizeRecent, summarizeFull, generateAll, generateOne, toggleActive, save"), 400);
  } catch (error) {
    return errorResponse(error);
  }
}
