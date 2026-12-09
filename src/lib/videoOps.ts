"use client";

const err = async (res: Response) => {
  const body = await res.json().catch(() => null);
  const m = body?.message;
  return (Array.isArray(m) ? m.join(", ") : m) || `Máy chủ trả lỗi ${res.status}.`;
};

/** Tách âm thanh của video clip (lần gửi thật) thành MP3 trên R2. */
export async function extractAudio(taskId: string, project: string, name: string, trim?: [number, number] | null): Promise<{ key: string; url: string }> {
  let res: Response;
  try {
    res = await fetch(`/api/ark/tasks/${encodeURIComponent(taskId)}/extract-audio`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project, name, trim: trim ?? null }) });
  } catch {
    throw new Error("Không kết nối được máy chủ.");
  }
  if (!res.ok) throw new Error(await err(res));
  return res.json();
}

/** Đọc thời lượng của video trong máy trước khi tải lên. */
export const videoMeta = (file: File) =>
  new Promise<{ dur: number; h: number }>((resolve) => {
    const v = document.createElement("video");
    const u = URL.createObjectURL(file);
    const done = (x: { dur: number; h: number }) => { URL.revokeObjectURL(u); resolve(x); };
    v.preload = "metadata";
    v.onloadedmetadata = () => done({ dur: Number.isFinite(v.duration) ? Math.round(v.duration) : 0, h: v.videoHeight });
    v.onerror = () => done({ dur: 0, h: 0 });
    v.src = u;
  });

/** Tải video của người dùng lên làm video của clip. */
export async function uploadClipVideo(project: string, clip: string, versionNo: number, ratio: string, file: File): Promise<{ id: string; videoUrl: string | null }> {
  const fd = new FormData();
  fd.set("project", project);
  fd.set("clip", clip);
  fd.set("versionNo", String(versionNo));
  fd.set("ratio", ratio);
  fd.set("file", file);
  let res: Response;
  try {
    res = await fetch("/api/ark/videos", { method: "POST", body: fd });
  } catch {
    throw new Error("Không kết nối được máy chủ.");
  }
  if (!res.ok) throw new Error(await err(res));
  return res.json();
}
