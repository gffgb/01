import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function countChineseWords(text: string) {
  return text.trim().replace(/\s+/g, "").length;
}

export function jsonResponse(data: unknown, init?: ResponseInit) {
  return Response.json(data, init);
}

export function errorResponse(error: unknown, status = 500) {
  const message = error instanceof Error ? error.message : "请求处理失败";
  return Response.json({ error: message }, { status });
}

export async function safeJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new Error("请求体不是有效 JSON");
  }
}

export function parseNumber(value: FormDataEntryValue | null, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}
