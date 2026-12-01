"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { ModelId, Resolution } from "./ark";
import type { ClipRun } from "./domain";
import { useWorkspace } from "./workspace";

/* =====================================================================
   CHẠY CLIP (CHẾ ĐỘ MÔ PHỎNG).
   Backend chưa có route gửi BytePlus, nên khi bấm "Tạo clip" tool chạy một lần mô phỏng:
   tiến độ vài giây rồi ra video giả. KHÔNG gọi BytePlus và KHÔNG tính tiền thật.
   Mọi chỗ hiển thị đều ghi rõ "mô phỏng". Khi nối gửi thật, thay phần start() là xong.
   ===================================================================== */

export const MOCK_VIDEO = "/mock/clip.mp4";
export const MOCK_MS = 6000;

export type Run = {
  id: string;
  clip: string;
  version: number;
  draft: boolean;
  startedAt: number;
  ms: number;
  model: ModelId;
  res: Resolution;
  dur: number;
  /** Chi phí ước tính theo bảng giá (không phải tiền đã trừ) */
  cost: number;
  confirmed?: boolean;
};
type Saved = Record<string, Run[]>;

const EVENT = "afs-runs-change";
const runsKey = (projectId: string, ep: string) => `afs-runs:${projectId}:${ep}`;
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
  if (!raw) return {};
  try { return (JSON.parse(raw) as Saved) ?? {}; } catch { return {}; }
};

/** Đồng hồ ở mức module để các hàm render không gọi Date.now() trực tiếp. */
export const clockNow = () => Date.now();

/** Trạng thái của một clip suy ra từ danh sách lần chạy và thời gian hiện tại. */
export function clipRunOf(list: Run[] | undefined, now: number): ClipRun | undefined {
  if (!list?.length) return undefined;
  const last = list[list.length - 1];
  const end = last.startedAt + last.ms;
  const running = now < end;
  const progress = running ? Math.max(0, Math.min(0.99, (now - last.startedAt) / last.ms)) : 1;
  const done = list.filter((r) => now >= r.startedAt + r.ms);
  const full = [...done].reverse().find((r) => !r.draft);
  return {
    id: last.id,
    version: last.version,
    draft: last.draft,
    status: running ? "running" : "succeeded",
    progress,
    cost: last.cost,
    model: last.model,
    res: last.res,
    dur: last.dur,
    videoUrl: running ? null : MOCK_VIDEO,
    count: list.length,
    fullDone: !!full,
    // Xác nhận khung cuối ở bản chạy nào (thật hoặc thử) cũng mở khóa clip kế, để test được luồng khi mới chạy thử
    fullConfirmed: done.some((r) => r.confirmed),
    simulated: true,
  };
}

export function useRuns() {
  const { project, episode } = useWorkspace();
  const key = runsKey(project.id, episode);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const runs = useMemo(() => parse(raw), [raw]);
  const [, setTick] = useState(0);
  const now = clockNow();
  const anyRunning = Object.values(runs).some((l) => l.length > 0 && now < l[l.length - 1].startedAt + l[l.length - 1].ms);

  // Đang có clip chạy thì vẽ lại 4 lần mỗi giây để thanh tiến độ chạy; xong thì dừng
  useEffect(() => {
    if (!anyRunning) return;
    const t = setInterval(() => setTick((x) => x + 1), 250);
    return () => clearInterval(t);
  }, [anyRunning]);

  const start = useCallback((clip: string, o: { draft: boolean; model: ModelId; res: Resolution; dur: number; cost: number }) => {
    if (!project.id) return undefined;
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const run: Run = { id: `${clip}-R${list.length + 1}`, clip, version: list.length + 1, startedAt: clockNow(), ms: MOCK_MS, ...o };
    write(key, { ...cur, [clip]: [...list, run] });
    return run;
  }, [key, project.id]);

  /** Người duyệt xác nhận khung cuối của lần chạy xong gần nhất (bản thật hoặc bản thử), để mở khóa clip kế */
  const confirm = useCallback((clip: string) => {
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const t = clockNow();
    let idx = -1;
    list.forEach((r, i) => { if (t >= r.startedAt + r.ms) idx = i; });
    if (idx < 0) return;
    write(key, { ...cur, [clip]: list.map((r, i) => (i === idx ? { ...r, confirmed: true } : r)) });
  }, [key]);

  const clear = useCallback((clip: string) => {
    const cur = parse(read(key));
    const { [clip]: _gone, ...rest } = cur;
    void _gone;
    write(key, rest);
  }, [key]);

  // Khi không có clip nào đang chạy, trả về một mốc cố định để dữ liệu suy ra không đổi qua từng lần vẽ lại
  const latestEnd = Object.values(runs).reduce((m, l) => (l.length ? Math.max(m, l[l.length - 1].startedAt + l[l.length - 1].ms) : m), 0);
  return { runs, now: anyRunning ? now : latestEnd + 1, anyRunning, start, confirm, clear };
}
