"use client";

export type ClipIssue = { code: string; msg: string };
export type ClipResult = { clip: string; state: "wait" | "writing" | "pass" | "fail"; rounds: number; issues: ClipIssue[]; prompt: string; blocks: Record<string, string>; refs: string[]; audio: string[]; usd: number };
export type ClipRun = { id: string; status: "running" | "done" | "failed"; model: string; clips: ClipResult[]; costUsd: number | null; error?: string };

export type ClipJob = { clip: string; seconds: number; shots: number; scene?: string; note?: string; beats: { text: string; dialogs: { speaker: string; quote: string }[] }[] };

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/agent${path}`, { ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
  if (!res.ok) throw new Error(Array.isArray(body?.message) ? body!.message.join(", ") : (body?.message ?? `Lỗi ${res.status}`));
  return body as T;
}

/** Nhờ Agent viết prompt video cho các clip và tự kiểm bằng script của skill (chạy nền ở server, hỏi tiến độ bằng getClipRun). Chỉ tốn tiền Claude. */
export const startClipRun = (b: { model?: string; picked?: boolean; ratio: string; clips: ClipJob[]; assets: { name: string; type: string; desc?: string }[]; voices: { name: string; who?: string }[] }) =>
  call<ClipRun>("/clip-runs", { method: "POST", body: JSON.stringify(b) });
export const getClipRun = (id: string) => call<ClipRun>(`/clip-runs/${id}`);
