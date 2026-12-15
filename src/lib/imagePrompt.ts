"use client";

import type { ImportedScript } from "./scriptImport";

/** Gói ngữ cảnh kịch bản cho một tài sản: mô tả có sẵn (file .md) và vài đoạn nhắc tới nó. */
export function scriptContextOf(data: ImportedScript | undefined, name: string): { desc: string; context: string } {
  if (!data) return { desc: "", context: "" };
  const plan = data.imagePlans?.find((p) => p.name === name);
  // File .md để mô tả tài sản ở trường status của kế hoạch ảnh
  const desc = plan?.prompt || (data.source === "kbtap" ? plan?.status ?? "" : "");
  const key = name.toLowerCase();
  const hit = (t: string) => t.toLowerCase().replace(/[\s_-]+/g, "").includes(key);
  const parts: string[] = [];
  for (const b of data.beats) {
    const lines = [b.text, ...b.dialogs.map((d) => `${d.speaker}: "${d.quote}"`)].join(" ");
    if (hit(lines)) parts.push(`- ${lines.replace(/\s+/g, " ").slice(0, 260)}`);
    if (parts.length >= 4) break;
  }
  return { desc, context: parts.join("\n") };
}

/** Nhờ Agent viết prompt ảnh Seedream cho một tài sản từ kịch bản. Rẻ (Haiku), chưa tạo ảnh. */
export async function writeImagePrompt(b: { name: string; type?: string; desc?: string; context?: string; idea?: string; ratio?: string }): Promise<string> {
  const res = await fetch("/api/agent/image-prompt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...b, useRef: false, replace: false }) });
  const body = (await res.json().catch(() => null)) as { prompt?: string; message?: string | string[] } | null;
  if (!res.ok || !body?.prompt) throw new Error(Array.isArray(body?.message) ? body!.message.join(", ") : (body?.message ?? `Lỗi ${res.status}`));
  return body.prompt;
}
