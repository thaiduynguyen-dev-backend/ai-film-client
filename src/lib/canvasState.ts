"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { ModelId, Resolution } from "./ark";
import { useWorkspace } from "./workspace";

/* =====================================================================
   TRẠNG THÁI CỦA CANVAS, lưu theo từng dự án và từng tập trong trình duyệt này:
   - vị trí các node bạn đã kéo,
   - tham chiếu bạn nối thêm hoặc gỡ khỏi một clip (so với gợi ý từ kịch bản),
   - bản nháp mô tả shot đang soạn, và thông số gửi của từng clip.
   ===================================================================== */

export type ClipOpts = { model: ModelId; res: Resolution; dur: number | null; draft: boolean };

export type CustomKind = "text" | "image" | "video" | "audio";
/** Node bạn tự tạo trên canvas. Video dùng id "V1", "V2"...; còn lại "t1", "i1", "a1"... */
export type CustomNode = {
  id: string;
  kind: CustomKind;
  /** Tên tham chiếu (@Tên) với ảnh và audio; tên hiển thị với văn bản */
  name: string;
  x: number;
  y: number;
  text?: string;
  file?: { key: string; fileName: string };
  /** Ảnh chụp từ video nào, ví dụ "T1C01 · cuối" */
  from?: string;
};

export type CanvasSaved = {
  pos: Record<string, { x: number; y: number }>;
  add: Record<string, string[]>;
  del: Record<string, string[]>;
  drafts: Record<string, string>;
  opts: Record<string, ClipOpts>;
  custom: CustomNode[];
  /** Tên gốc trong kịch bản → tên bạn đổi (chỉ áp dụng trên canvas) */
  rename: Record<string, string>;
};

export const DEFAULT_OPTS: ClipOpts = { model: "2.5", res: "720p", dur: null, draft: false };
const EMPTY: CanvasSaved = { pos: {}, add: {}, del: {}, drafts: {}, opts: {}, custom: [], rename: {} };

const EVENT = "afs-canvas-change";
export const canvasKey = (projectId: string, ep: string) => `afs-canvas:${projectId}:${ep}`;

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
const write = (key: string, v: CanvasSaved) => {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* bị chặn lưu thì chỉ mất khi tải lại */ }
  window.dispatchEvent(new Event(EVENT));
};
const parse = (raw: string): CanvasSaved => {
  if (!raw) return EMPTY;
  try { return { ...EMPTY, ...(JSON.parse(raw) as Partial<CanvasSaved>) }; } catch { return EMPTY; }
};

export function useCanvasState() {
  const { project, episode } = useWorkspace();
  const key = canvasKey(project.id, episode);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const saved = useMemo(() => parse(raw), [raw]);

  const patch = useCallback((fn: (s: CanvasSaved) => CanvasSaved) => {
    if (!project.id) return;
    write(key, fn(parse(read(key))));
  }, [key, project.id]);

  return {
    saved,
    setPositions: (p: Record<string, { x: number; y: number }>) => patch((s) => ({ ...s, pos: { ...s.pos, ...p } })),
    resetLayout: () => patch((s) => ({ ...s, pos: {} })),
    /** Nối một tài sản hoặc giọng vào clip */
    link: (clip: string, name: string) =>
      patch((s) => ({
        ...s,
        add: { ...s.add, [clip]: Array.from(new Set([...(s.add[clip] ?? []), name])) },
        del: { ...s.del, [clip]: (s.del[clip] ?? []).filter((n) => n !== name) },
      })),
    /** Gỡ một tham chiếu khỏi clip */
    unlink: (clip: string, name: string) =>
      patch((s) => ({
        ...s,
        add: { ...s.add, [clip]: (s.add[clip] ?? []).filter((n) => n !== name) },
        del: { ...s.del, [clip]: Array.from(new Set([...(s.del[clip] ?? []), name])) },
      })),
    setDraft: (clip: string, text: string | null) =>
      patch((s) => {
        const drafts = { ...s.drafts };
        if (text === null) delete drafts[clip];
        else drafts[clip] = text;
        return { ...s, drafts };
      }),
    addCustom: (n: CustomNode) => patch((s) => ({ ...s, custom: [...s.custom, n] })),
    updateCustom: (id: string, p: Partial<CustomNode>) => patch((s) => ({ ...s, custom: s.custom.map((c) => (c.id === id ? { ...c, ...p } : c)) })),
    removeCustom: (id: string) => patch((s) => ({ ...s, custom: s.custom.filter((c) => c.id !== id) })),
    /**
     * Đổi tên tham chiếu từ old sang next. Node tự tạo (customId) đổi thẳng tên; tài sản/giọng của kịch bản
     * lưu thành tên đổi (tên gốc vẫn giữ). Các @old trong bản nháp và các nối/gỡ đã lưu cũng đổi theo.
     */
    renameRef: (old: string, next: string, customId?: string) =>
      patch((s) => {
        const re = new RegExp(`@${old}(?![A-Za-z0-9_])`, "g");
        const map = (a: string[]) => a.map((n) => (n === old ? next : n));
        const rename = { ...s.rename };
        if (!customId) {
          const orig = Object.keys(rename).find((k) => rename[k] === old) ?? old;
          if (next === orig) delete rename[orig];
          else rename[orig] = next;
        }
        return {
          ...s,
          rename,
          custom: customId ? s.custom.map((c) => (c.id === customId ? { ...c, name: next } : c)) : s.custom,
          drafts: Object.fromEntries(Object.entries(s.drafts).map(([k, t]) => [k, t.replace(re, `@${next}`)])),
          add: Object.fromEntries(Object.entries(s.add).map(([k, a]) => [k, map(a)])),
          del: Object.fromEntries(Object.entries(s.del).map(([k, a]) => [k, map(a)])),
        };
      }),
    setOpts: (clip: string, o: Partial<ClipOpts>) =>
      patch((s) => ({ ...s, opts: { ...s.opts, [clip]: { ...DEFAULT_OPTS, ...(s.opts[clip] ?? {}), ...o } } })),
  };
}
