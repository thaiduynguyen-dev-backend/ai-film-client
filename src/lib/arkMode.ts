"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/** Máy chủ đã có khóa BytePlus và R2 chưa (gửi thật cần cả hai) */
export type ArkStatus = { configured: boolean; storage: boolean; maxConcurrency: number; mentionStyle: "bracket" | "keep" };

const KEY = "afs-real-send";
const EVENT = "afs-real-send-change";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
};
const read = () => { try { return localStorage.getItem(KEY) === "1" ? "1" : ""; } catch { return ""; } };

/**
 * Chế độ chạy clip: mô phỏng (mặc định, không tốn tiền) hay gửi thật BytePlus (tốn tiền).
 * Công tắc nhớ trong trình duyệt này; gửi thật chỉ bật được khi máy chủ đã cấu hình khóa và R2.
 */
export function useArkMode() {
  const [status, setStatus] = useState<ArkStatus | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/ark/status").then((r) => (r.ok ? r.json() : null)).then((s: ArkStatus | null) => { if (alive) setStatus(s); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  const on = useSyncExternalStore(subscribe, read, () => "") === "1";
  const available = !!status?.configured && !!status?.storage;
  const setReal = useCallback((v: boolean) => {
    try { if (v) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* chỉ mất khi tải lại */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return { status, available, real: on && available, setReal };
}
