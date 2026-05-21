import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const versions = await prisma.chapterVersion.findMany({
      where: { chapterId: id },
      orderBy: [{ version: "desc" }, { createdAt: "desc" }],
    });
    return jsonResponse({ versions });
  } catch (error) {
    return errorResponse(error);
  }
}
