"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useWorkspace } from "./workspace";

/* =====================================================================
   CẮT NGẮN CLIP (không phá video gốc): lưu đoạn giữ lại [từ giây, đến giây] cho từng clip.
   Ghép và xuất phát đúng đoạn này; video gốc vẫn còn nguyên để cắt lại.
   ===================================================================== */

export type Trim = [number, number];
type Saved = Record<string, Trim>;

const EVENT = "afs-trims-change";
const keyOf = (projectId: string, ep: string) => `afs-trims:${projectId}:${ep}`;
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const read = (key: string): string => {
  try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
};
const parse = (raw: string): Saved => {
  if (!raw) return {};
  try { return (JSON.parse(raw) as Saved) ?? {}; } catch { return {}; }
};

export function useTrims() {
  const { project, episode } = useWorkspace();
  const key = keyOf(project.id, episode);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const trims = useMemo(() => parse(raw), [raw]);

  /** Đặt đoạn giữ lại của clip; null là bỏ cắt, dùng nguyên video. */
  const setTrim = useCallback((clip: string, t: Trim | null) => {
    if (!project.id) return;
    const cur = parse(read(key));
    if (t) cur[clip] = t;
    else delete cur[clip];
    try { localStorage.setItem(key, JSON.stringify(cur)); } catch { /* bị chặn lưu thì chỉ mất khi tải lại */ }
    window.dispatchEvent(new Event(EVENT));
  }, [key, project.id]);

  return { trims, setTrim };
}

/** Độ dài sau khi cắt, hoặc độ dài gốc nếu không cắt. */
export const trimmedLen = (full: number, t?: Trim) => (t ? Math.max(0, t[1] - t[0]) : full);
