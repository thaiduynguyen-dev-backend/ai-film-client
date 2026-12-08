"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { useWorkspace } from "./workspace";

/* =====================================================================
   GHÉP THỬ: chọn clip nào vào bản ghép thử, và đánh dấu từng mối nối giữa hai clip liền nhau (ổn hay lệch).
   Lưu cùng nhóm "afs-trims" nên tự đồng bộ lên máy chủ như đoạn cắt clip.
   ===================================================================== */

export type JoinMark = "ok" | "bad";
type Saved = { off?: string[]; joins?: Record<string, JoinMark> };

const EVENT = "afs-trial-change";
const keyOf = (projectId: string, ep: string) => `afs-trims:${projectId}:${ep}:trial`;
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
};
const read = (key: string): string => {
  try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
};
const parse = (raw: string): Saved => {
  if (!raw) return {};
  try { return (JSON.parse(raw) as Saved) ?? {}; } catch { return {}; }
};

/** Mã mối nối giữa clip a và clip b liền sau */
export const joinId = (a: string, b: string) => `${a}>${b}`;

export function useTrial() {
  const { project, episode } = useWorkspace();
  const key = keyOf(project.id, episode);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const saved = useMemo(() => parse(raw), [raw]);

  const write = useCallback((fn: (s: Saved) => Saved) => {
    if (!project.id) return;
    const next = fn(parse(read(key)));
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* bị chặn lưu thì chỉ mất khi tải lại */ }
    window.dispatchEvent(new Event(EVENT));
  }, [key, project.id]);

  return {
    /** Clip bị bỏ khỏi bản ghép thử */
    off: useMemo(() => new Set(saved.off ?? []), [saved]),
    joins: saved.joins ?? {},
    toggle: (clip: string) => write((s) => ({ ...s, off: (s.off ?? []).includes(clip) ? (s.off ?? []).filter((x) => x !== clip) : [...(s.off ?? []), clip] })),
    setOnly: (clips: string[], all: string[]) => write((s) => ({ ...s, off: all.filter((c) => !clips.includes(c)) })),
    mark: (id: string, m: JoinMark | null) => write((s) => {
      const joins = { ...(s.joins ?? {}) };
      if (m) joins[id] = m; else delete joins[id];
      return { ...s, joins };
    }),
  };
}
