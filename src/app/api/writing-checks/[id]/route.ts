import { prisma } from "@/lib/db";
import { errorResponse, jsonResponse, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const data = await safeJson<{ resolved?: boolean }>(request);
    const check = await prisma.writingCheck.update({
      where: { id },
      data: { resolved: Boolean(data.resolved) },
    });
    return jsonResponse({ check });
  } catch (error) {
    return errorResponse(error);
  }
}
