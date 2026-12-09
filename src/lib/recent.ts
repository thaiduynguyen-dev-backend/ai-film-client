"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Thời điểm mở gần nhất của từng dự án (chỉ lưu trong trình duyệt này). */
const KEY = "afs-opened";
const EVT = "afs-opened-change";
const EMPTY = "{}";

const read = () => { try { return localStorage.getItem(KEY) ?? EMPTY; } catch { return EMPTY; } };
const subscribe = (cb: () => void) => {
  window.addEventListener(EVT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVT, cb); window.removeEventListener("storage", cb); };
};

export function markOpened(projectId: string) {
  try {
    const m = JSON.parse(read()) as Record<string, number>;
    m[projectId] = Date.now();
    localStorage.setItem(KEY, JSON.stringify(m));
    window.dispatchEvent(new Event(EVT));
  } catch {}
}

export function useOpened(): Record<string, number> {
  const raw = useSyncExternalStore(subscribe, read, () => EMPTY);
  try { return JSON.parse(raw) as Record<string, number>; } catch { return {}; }
}

export const openedLabel = (ts?: number) =>
  ts ? `Mở gần nhất ${new Date(ts).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}` : "Chưa mở lần nào";

/** Sắp xếp: dự án mở gần đây nhất lên đầu. */
export function useSortedProjects<T extends { id: string }>(projects: T[]): T[] {
  const opened = useOpened();
  const sort = useCallback((l: T[]) => [...l].sort((a, b) => (opened[b.id] ?? 0) - (opened[a.id] ?? 0)), [opened]);
  return sort(projects);
}
