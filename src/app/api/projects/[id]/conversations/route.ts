import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse } from "@/lib/utils";

type Props = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, { params }: Props) {
  try {
    const { id: projectId } = await params;
    const url = new URL(request.url);
    const limit = Math.min(Number(url.searchParams.get("limit")) || 50, 200);
    const before = url.searchParams.get("before");

    const where: Record<string, unknown> = { projectId };
    if (before) {
      where.createdAt = { lt: new Date(before) };
    }

    const messages = await prisma.conversationMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
    });

    return jsonResponse({ messages: messages.reverse() });
  } catch (error) {
    return errorResponse(error);
  }
}
