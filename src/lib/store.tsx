"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { initialFrames, initialPacks, shots, type Frame, type SizeClass } from "./shots";
import { buildInitialVersions, changedBlocks, totalChars, type Outcome, type PromptVersion } from "./prompts";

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

const Ctx = createContext<Store | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [frames, setFrames] = useState<Frame[]>(initialFrames);
  const [packs, setPacks] = useState<Record<string, string[]>>(initialPacks);
  const [versions, setVersions] = useState<Record<string, PromptVersion[]>>(buildInitialVersions);
  const seq = useRef(1);

  const toggleRef = useCallback((target: string, frameId: string) => {
    setPacks((p) => {
      const cur = p[target] ?? [];
      return { ...p, [target]: cur.includes(frameId) ? cur.filter((x) => x !== frameId) : [...cur, frameId] };
    });
  }, []);

  const moveRef = useCallback((target: string, frameId: string, dir: -1 | 1) => {
    setPacks((p) => {
      const cur = [...(p[target] ?? [])];
      const i = cur.indexOf(frameId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= cur.length) return p;
      [cur[i], cur[j]] = [cur[j], cur[i]];
      return { ...p, [target]: cur };
    });
  }, []);

  const approveFrame = useCallback((frameId: string) => {
    setFrames((f) => f.map((x) => (x.id === frameId ? { ...x, approved: true } : x)));
  }, []);

  const addFrame = useCallback((shotId: string, t: number) => {
    const sh = shots.find((s) => s.id === shotId);
    if (!sh) return undefined;
    const fr: Frame = {
      id: `${shotId}-x${seq.current++}`, shot: shotId, label: `Cắt tại ${t.toFixed(1).replace(".", ",")}s`, t: +t.toFixed(2),
      source: "extracted", angle: sh.angle, sizeClass: sh.sizeClass, station: sh.station, approved: false,
    };
    setFrames((f) => [...f, fr]);
    return fr;
  }, []);

  const addAngle = useCallback((shotId: string, angle: string, sizeClass: SizeClass) => {
    const sh = shots.find((s) => s.id === shotId);
    if (!sh) return undefined;
    const fr: Frame = {
      id: `${shotId}-ai${seq.current++}`, shot: shotId, label: `Góc ${angle.toLowerCase()}`, t: +(sh.end - 0.04).toFixed(2),
      source: "ai-angle", angle, sizeClass, station: sh.station, approved: false,
    };
    setFrames((f) => [...f, fr]);
    return fr;
  }, []);

  const saveVersion = useCallback((clip: string, blocks: Record<string, string>, note: string, symptom?: string, outcome: Outcome = "Chưa gửi") => {
    const list = versions[clip] ?? [];
    const prev = list[list.length - 1];
    const v = (prev?.v ?? 0) + 1;
    const nv: PromptVersion = {
      id: `${clip}-V${v}`, clip, v, createdAt: "vừa xong", author: "Lan", note, symptom,
      changed: prev ? changedBlocks(prev.blocks, blocks) : [], blocks: { ...blocks },
      checks: { errors: 0, warns: totalChars(blocks) > 14500 ? 1 : 0 }, outcome, active: true,
    };
    setVersions((all) => ({ ...all, [clip]: [...(all[clip] ?? []).map((x) => ({ ...x, active: false })), nv] }));
    return nv;
  }, [versions]);

  const setActive = useCallback((clip: string, v: number) => {
    setVersions((all) => ({ ...all, [clip]: (all[clip] ?? []).map((x) => ({ ...x, active: x.v === v })) }));
  }, []);

  const value = useMemo(
    () => ({ frames, packs, toggleRef, moveRef, approveFrame, addFrame, addAngle, versions, saveVersion, setActive }),
    [frames, packs, toggleRef, moveRef, approveFrame, addFrame, addAngle, versions, saveVersion, setActive],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProject() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useProject phải nằm trong ProjectProvider");
  return v;
}
