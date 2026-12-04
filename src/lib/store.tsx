"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { initialFrames, initialPacks, shots, type Frame, type SizeClass } from "./shots";
import { changedBlocks, totalChars, type Outcome, type PromptVersion } from "./prompts";
import { useWorkspace } from "./workspace";

type Store = {
  frames: Frame[];
  packs: Record<string, string[]>;
  /** Thêm/bỏ khung khỏi gói reference của clip đích */
  toggleRef: (target: string, frameId: string) => void;
  moveRef: (target: string, frameId: string, dir: -1 | 1) => void;
  approveFrame: (frameId: string) => void;
  /** Cắt thêm một khung từ video của shot tại mốc t (giây, tính trong clip) */
  addFrame: (shotId: string, t: number) => Frame | undefined;
  /** Tạo góc phụ từ khung cuối (mock, chưa gọi API) */
  addAngle: (shotId: string, angle: string, sizeClass: SizeClass) => Frame | undefined;
  /** Phiên bản prompt của từng clip (V1 là cũ nhất) */
  versions: Record<string, PromptVersion[]>;
  /** Lưu nội dung hiện tại thành phiên bản mới, giữ nguyên các bản cũ */
  saveVersion: (clip: string, blocks: Record<string, string>, note: string, symptom?: string, outcome?: Outcome) => PromptVersion;
  /** Đặt một phiên bản làm bản đang dùng trong phim */
  setActive: (clip: string, v: number) => void;
};

/* =====================================================================
   Khung hình, gói reference và phiên bản prompt được lưu trong trình duyệt theo từng dự án và tập
   (cùng cách với Canvas và kết quả chạy clip), nên tải lại trang không mất.
   Chưa lưu trên máy chủ: đổi trình duyệt hoặc máy khác sẽ không thấy.
   ===================================================================== */
type Saved = { frames: Frame[]; packs: Record<string, string[]>; versions: Record<string, PromptVersion[]>; seq: number };

const EVENT = "afs-store-change";
const storeKey = (projectId: string, ep: string) => `afs-store:${projectId}:${ep}`;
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
const write = (key: string, v: Saved) => {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* bị chặn lưu thì chỉ mất khi tải lại */ }
  window.dispatchEvent(new Event(EVENT));
};
const parse = (raw: string): Saved => {
  const base: Saved = { frames: initialFrames, packs: initialPacks, versions: {}, seq: 1 };
  if (!raw) return base;
  try {
    const p = JSON.parse(raw) as Partial<Saved>;
    return { frames: p.frames ?? base.frames, packs: p.packs ?? base.packs, versions: p.versions ?? base.versions, seq: p.seq ?? 1 };
  } catch {
    return base;
  }
};

const Ctx = createContext<Store | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { project, episode } = useWorkspace();
  const key = storeKey(project.id, episode);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const saved = useMemo(() => parse(raw), [raw]);

  /** Đọc bản mới nhất, sửa, ghi lại (an toàn khi gọi liên tiếp) */
  const patch = useCallback((fn: (s: Saved) => Saved) => {
    if (!project.id) return;
    write(key, fn(parse(read(key))));
  }, [key, project.id]);

  const toggleRef = useCallback((target: string, frameId: string) => {
    patch((s) => {
      const cur = s.packs[target] ?? [];
      return { ...s, packs: { ...s.packs, [target]: cur.includes(frameId) ? cur.filter((x) => x !== frameId) : [...cur, frameId] } };
    });
  }, [patch]);

  const moveRef = useCallback((target: string, frameId: string, dir: -1 | 1) => {
    patch((s) => {
      const cur = [...(s.packs[target] ?? [])];
      const i = cur.indexOf(frameId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= cur.length) return s;
      [cur[i], cur[j]] = [cur[j], cur[i]];
      return { ...s, packs: { ...s.packs, [target]: cur } };
    });
  }, [patch]);

  const approveFrame = useCallback((frameId: string) => {
    patch((s) => ({ ...s, frames: s.frames.map((x) => (x.id === frameId ? { ...x, approved: true } : x)) }));
  }, [patch]);

  const addFrame = useCallback((shotId: string, t: number) => {
    const sh = shots.find((s) => s.id === shotId);
    if (!sh || !project.id) return undefined;
    const cur = parse(read(key));
    const fr: Frame = {
      id: `${shotId}-x${cur.seq}`, shot: shotId, label: `Cắt tại ${t.toFixed(1).replace(".", ",")}s`, t: +t.toFixed(2),
      source: "extracted", angle: sh.angle, sizeClass: sh.sizeClass, station: sh.station, approved: false,
    };
    write(key, { ...cur, frames: [...cur.frames, fr], seq: cur.seq + 1 });
    return fr;
  }, [key, project.id]);

  const addAngle = useCallback((shotId: string, angle: string, sizeClass: SizeClass) => {
    const sh = shots.find((s) => s.id === shotId);
    if (!sh || !project.id) return undefined;
    const cur = parse(read(key));
    const fr: Frame = {
      id: `${shotId}-ai${cur.seq}`, shot: shotId, label: `Góc ${angle.toLowerCase()}`, t: +(sh.end - 0.04).toFixed(2),
      source: "ai-angle", angle, sizeClass, station: sh.station, approved: false,
    };
    write(key, { ...cur, frames: [...cur.frames, fr], seq: cur.seq + 1 });
    return fr;
  }, [key, project.id]);

  const saveVersion = useCallback((clip: string, blocks: Record<string, string>, note: string, symptom?: string, outcome: Outcome = "Chưa gửi") => {
    const cur = parse(read(key));
    const list = cur.versions[clip] ?? [];
    const prev = list[list.length - 1];
    const v = (prev?.v ?? 0) + 1;
    const nv: PromptVersion = {
      id: `${clip}-V${v}`, clip, v, createdAt: "vừa xong", author: "Bạn", note, symptom,
      changed: prev ? changedBlocks(prev.blocks, blocks) : [], blocks: { ...blocks },
      checks: { errors: 0, warns: totalChars(blocks) > 14500 ? 1 : 0 }, outcome, active: true,
    };
    if (project.id) write(key, { ...cur, versions: { ...cur.versions, [clip]: [...list.map((x) => ({ ...x, active: false })), nv] } });
    return nv;
  }, [key, project.id]);

  const setActive = useCallback((clip: string, v: number) => {
    patch((s) => ({ ...s, versions: { ...s.versions, [clip]: (s.versions[clip] ?? []).map((x) => ({ ...x, active: x.v === v })) } }));
  }, [patch]);

  const value = useMemo(
    () => ({ frames: saved.frames, packs: saved.packs, toggleRef, moveRef, approveFrame, addFrame, addAngle, versions: saved.versions, saveVersion, setActive }),
    [saved, toggleRef, moveRef, approveFrame, addFrame, addAngle, saveVersion, setActive],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProject() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useProject phải nằm trong ProjectProvider");
  return v;
}
