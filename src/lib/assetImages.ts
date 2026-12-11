"use client";

import { useEffect, useState } from "react";

/* Ảnh tài sản: tải lên R2 qua backend, xem bằng link ký có hạn.
   Quy định ảnh đầu vào của BytePlus: PNG/JPG/WEBP, dưới 30 MB, mỗi cạnh 300 đến 6000 px, tỉ lệ rộng/cao từ 0,4 đến 2,5. */

export const MAX_IMAGE_BYTES = 30 * 1024 * 1024;

/** Kiểm ảnh ở trình duyệt trước khi tải lên. Trả về lý do nếu không đạt, hoặc null nếu ổn. */
export async function checkImage(file: File, opts: { skipDims?: boolean } = {}): Promise<string | null> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return "chỉ nhận PNG, JPG hoặc WEBP";
  if (file.size > MAX_IMAGE_BYTES) return "ảnh lớn hơn 30 MB";
  if (opts.skipDims) return null; // logo không gửi BytePlus nên không cần theo giới hạn kích thước ảnh tham chiếu
  try {
    const bmp = await createImageBitmap(file);
    const { width: w, height: h } = bmp;
    bmp.close();
    if (w < 300 || h < 300 || w > 6000 || h > 6000) return `kích thước ${w}×${h}, mỗi cạnh phải từ 300 đến 6000 px`;
    const r = w / h;
    if (r < 0.4 || r > 2.5) return `tỉ lệ ${r.toFixed(2)} ngoài khoảng 0,4 đến 2,5`;
  } catch {
    return "không đọc được ảnh";
  }
  return null;
}

export async function uploadAssetImage(project: string, name: string, file: File): Promise<{ key: string; url: string }> {
  const fd = new FormData();
  fd.set("project", project);
  fd.set("name", name);
  fd.set("file", file);
  let res: Response;
  try {
    res = await fetch("/api/assets/upload", { method: "POST", body: fd });
  } catch {
    throw new Error("không kết nối được máy chủ");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const m = body?.message;
    throw new Error((Array.isArray(m) ? m.join(", ") : m) || `máy chủ trả lỗi ${res.status}`);
  }
  urlCache.set(body.key, { url: body.url, at: Date.now() });
  return body;
}

/** Tạo ảnh tài sản bằng Seedream từ prompt ảnh, lưu về R2 (tốn tiền thật). Ném Error tiếng Việt nếu thất bại. */
export async function generateAssetImage(project: string, name: string, prompt: string, ratio: string, model = "5.0-lite", refs: string[] = []): Promise<{ key: string; url: string; costUsd: number }> {
  let res: Response;
  try {
    res = await fetch("/api/ark/images", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project, name, prompt, ratio, model, ...(refs.length ? { refs } : {}) }) });
  } catch {
    throw new Error("không kết nối được máy chủ");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const m = body?.message;
    throw new Error((Array.isArray(m) ? m.join(", ") : m) || `máy chủ trả lỗi ${res.status}`);
  }
  urlCache.set(body.key, { url: body.url, at: Date.now() });
  return body;
}

/** Lưu khung cuối gốc (do BytePlus trả về) của một clip thật thành ảnh tài sản trên R2. */
export async function saveLastFrameAsset(project: string, taskId: string, name: string): Promise<{ key: string; url: string }> {
  let res: Response;
  try {
    res = await fetch(`/api/ark/tasks/${encodeURIComponent(taskId)}/last-frame`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ project, name }) });
  } catch {
    throw new Error("không kết nối được máy chủ");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const m = body?.message;
    throw new Error((Array.isArray(m) ? m.join(", ") : m) || `máy chủ trả lỗi ${res.status}`);
  }
  urlCache.set(body.key, { url: body.url, at: Date.now() });
  return body;
}

export const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

/** Kiểm audio giọng ở trình duyệt: WAV hoặc MP3, tối đa 15 MB (giới hạn của BytePlus). */
export function checkAudio(file: File): string | null {
  const okType = /^audio\/(wav|x-wav|wave|mpeg|mp3)$/.test(file.type) || /\.(wav|mp3)$/i.test(file.name);
  if (!okType) return "chỉ nhận audio WAV hoặc MP3";
  if (file.size > MAX_AUDIO_BYTES) return "audio lớn hơn 15 MB";
  if (file.size === 0) return "file rỗng";
  return null;
}

export async function uploadAssetAudio(project: string, name: string, file: File): Promise<{ key: string; url: string }> {
  const fd = new FormData();
  fd.set("project", project);
  fd.set("name", name);
  fd.set("file", file);
  let res: Response;
  try {
    res = await fetch("/api/assets/upload-audio", { method: "POST", body: fd });
  } catch {
    throw new Error("không kết nối được máy chủ");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const m = body?.message;
    throw new Error((Array.isArray(m) ? m.join(", ") : m) || `máy chủ trả lỗi ${res.status}`);
  }
  urlCache.set(body.key, { url: body.url, at: Date.now() });
  return body;
}

const urlCache = new Map<string, { url: string; at: number }>();
const FRESH_MS = 50 * 60 * 1000; // link ký sống 1 giờ, làm mới sau 50 phút

/** Link còn hạn trong bộ nhớ tạm, hoặc null */
const freshUrl = (key: string): string | null => {
  const hit = urlCache.get(key);
  return hit && Date.now() - hit.at < FRESH_MS ? hit.url : null;
};

/** Link xem ảnh theo khóa tệp (có nhớ tạm). Trả null khi đang tải hoặc lỗi. */
export function useAssetUrl(key: string | undefined): string | null {
  const cached = key ? freshUrl(key) : null;
  const [fetched, setFetched] = useState<{ key?: string; url: string | null }>({ url: null });
  useEffect(() => {
    if (!key || freshUrl(key)) return;
    let alive = true;
    fetch(`/api/assets/url?key=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { url: string }) => { urlCache.set(key, { url: j.url, at: Date.now() }); if (alive) setFetched({ key, url: j.url }); })
      .catch(() => { if (alive) setFetched({ key, url: null }); });
    return () => { alive = false; };
  }, [key]);
  return cached ?? (fetched.key === key ? fetched.url : null);
}
