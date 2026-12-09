"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { ModelId, Resolution } from "./ark";
import type { ClipRun } from "./domain";
import { useWorkspace } from "./workspace";

/* =====================================================================
   CHẠY CLIP. Có hai chế độ, ghi rõ trên từng kết quả:
   - Mô phỏng (mặc định): tiến độ vài giây rồi ra video giả. KHÔNG gọi BytePlus, KHÔNG tốn tiền.
   - Gửi thật: gửi lên máy chủ, máy chủ gọi BytePlus. TỐN TIỀN THẬT. Trạng thái lấy về bằng cách hỏi máy chủ vài giây một lần;
     video xong được máy chủ lưu về R2.
   ===================================================================== */

export const MOCK_VIDEO = "/mock/clip.mp4";
export const MOCK_MS = 6000;
/** Bản thử dùng được để render bản cuối trong 14 ngày (BytePlus, draft tạo từ 28/10/2026) */
export const DRAFT_TTL_MS = 14 * 24 * 3600_000;
/** Thanh tiến độ của clip thật chỉ là ước lượng theo thời gian (BytePlus không báo phần trăm): thường vài phút */
const REAL_TYPICAL_MS = 150_000;
const POLL_MS = 5000;
/** Link video ký sẵn của R2 sống 1 giờ: làm mới trước khi hết hạn */
const URL_TTL_MS = 40 * 60_000;

export type RealState = "running" | "succeeded" | "failed" | "cancelled";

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
  /** Chi phí ước tính theo bảng giá (không phải tiền đã trừ). Với clip thật xong thì là số tính từ token API trả về. */
  cost: number;
  confirmed?: boolean;
  /** Chỉ có ở lần gửi thật */
  real?: boolean;
  taskId?: string;
  /** Bản thử: hạn dùng để render bản cuối (ms). Bản cuối: mã lần chạy (bản thử) mà nó render từ. */
  expiresAt?: number;
  draftOf?: string;
  state?: RealState;
  videoUrl?: string;
  urlAt?: number;
  lastFrameUrl?: string;
  err?: { code: string; message: string };
  endedAt?: number;
  /** Video do người dùng tải lên thay cho video AI (không tốn tiền) */
  uploaded?: boolean;
  fileName?: string;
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

type St = "running" | "succeeded" | "failed";
const stateOf = (r: Run, now: number): St => {
  if (r.real) return r.state === "succeeded" ? "succeeded" : r.state === "failed" || r.state === "cancelled" ? "failed" : "running";
  return now < r.startedAt + r.ms ? "running" : "succeeded";
};
export const runState = (r: Run, now: number): St => stateOf(r, now);
const endOf = (r: Run) => (r.real ? (r.endedAt ?? r.startedAt) : r.startedAt + r.ms);

/** Trạng thái của một clip suy ra từ danh sách lần chạy và thời gian hiện tại. */
export function clipRunOf(list: Run[] | undefined, now: number): ClipRun | undefined {
  if (!list?.length) return undefined;
  const last = list[list.length - 1];
  const st = stateOf(last, now);
  const running = st === "running";
  const total = last.real ? REAL_TYPICAL_MS : last.ms;
  const progress = running ? Math.max(0, Math.min(0.97, (now - last.startedAt) / total)) : 1;
  const done = list.filter((r) => stateOf(r, now) === "succeeded");
  const full = [...done].reverse().find((r) => !r.draft);
  const realDone = done.filter((r) => r.real && r.taskId);
  const fullReal = [...realDone].reverse().find((r) => !r.draft);
  const anyReal = realDone[realDone.length - 1];
  return {
    id: last.id,
    version: last.version,
    draft: last.draft,
    status: st,
    progress,
    cost: last.cost,
    model: last.model,
    res: last.res,
    dur: last.dur,
    videoUrl: st !== "succeeded" ? null : last.real ? (last.videoUrl ?? null) : MOCK_VIDEO,
    lastFrameUrl: last.lastFrameUrl,
    error: last.err,
    count: list.length,
    fullDone: !!full,
    // Xác nhận khung cuối ở bản chạy nào (thật hoặc thử) cũng mở khóa clip kế, để test được luồng khi mới chạy thử
    fullConfirmed: done.some((r) => r.confirmed),
    simulated: !last.real,
    exportTaskId: (fullReal ?? anyReal)?.taskId,
    exportDraft: !fullReal && !!anyReal,
    lastTaskId: anyReal?.taskId,
    draftFinal: (() => {
      const d = [...realDone].reverse().find((r) => r.draft);
      return d ? { runId: d.id, expiresAt: d.expiresAt ?? null, done: list.some((r) => r.draftOf === d.id) } : undefined;
    })(),
  };
}

/** Lần gửi thật: dữ liệu gửi lên máy chủ */
export type SendPayload = {
  project: string;
  episode: string;
  clip: string;
  versionNo: number;
  prompt: string;
  model: ModelId;
  res: Resolution;
  draft: boolean;
  dur: number;
  ratio: string;
  images: { name: string; key: string }[];
  audios: { name: string; key: string }[];
};

type TaskView = {
  id: string; status: "local_queued" | "queued" | "running" | "succeeded" | "failed" | "expired" | "cancelled";
  costUsd: number; videoUrl: string | null; lastFrameUrl: string | null; errorCode: string | null; errorMessage: string | null;
};

const apiError = async (res: Response) => {
  const body = await res.json().catch(() => null);
  const m = body?.message;
  return (Array.isArray(m) ? m.join(", ") : m) || `Máy chủ trả lỗi ${res.status}.`;
};

/** Tổng chi phí của dự án: cộng các lần gửi thật đã chạy xong ở mọi tập (số tính từ token BytePlus trả về). Mô phỏng không tính. */
export function useProjectSpent() {
  const { project } = useWorkspace();
  const prefix = `afs-runs:${project.id}:`;
  const sum = (): string => {
    let total = 0, n = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(prefix)) continue;
        for (const list of Object.values(parse(localStorage.getItem(k) ?? ""))) {
          for (const r of list) if (r.real && r.state === "succeeded") { total += r.cost || 0; n++; }
        }
      }
    } catch { /* bỏ qua */ }
    return `${total}|${n}`;
  };
  const raw = useSyncExternalStore(subscribe, sum, () => "0|0");
  const [total, n] = raw.split("|");
  return { total: Number(total), count: Number(n) };
}

export function useRuns() {
  const { project, episode } = useWorkspace();
  const key = runsKey(project.id, episode);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const runs = useMemo(() => parse(raw), [raw]);
  const [, setTick] = useState(0);
  const now = clockNow();
  const anyRunning = Object.values(runs).some((l) => l.length > 0 && stateOf(l[l.length - 1], now) === "running");
  // Clip mô phỏng cần vẽ mượt (4 lần/giây). Clip thật chỉ có thanh ước lượng 2,5 phút nên 1 lần/giây là đủ, đỡ nặng trang Canvas
  const anySim = Object.values(runs).some((l) => l.length > 0 && !l[l.length - 1].real && stateOf(l[l.length - 1], now) === "running");

  // Đang có clip chạy thì vẽ lại 4 lần mỗi giây để thanh tiến độ chạy; xong thì dừng
  useEffect(() => {
    if (!anyRunning) return;
    const t = setInterval(() => setTick((x) => x + 1), anySim ? 250 : 1000);
    return () => clearInterval(t);
  }, [anyRunning, anySim]);

  // Clip thật: hỏi máy chủ trạng thái của các tác vụ còn chạy; làm mới link video sắp hết hạn
  const pollKey = Object.values(runs).flat().filter((r) => r.real && r.taskId && (r.state === "running" || (r.state === "succeeded" && clockNow() - (r.urlAt ?? 0) > URL_TTL_MS))).map((r) => r.taskId).join(",");
  useEffect(() => {
    if (!pollKey) return;
    let alive = true;
    const tick = async () => {
      for (const taskId of pollKey.split(",")) {
        try {
          const res = await fetch(`/api/ark/tasks/${taskId}`);
          if (!res.ok || !alive) continue;
          const t = (await res.json()) as TaskView;
          const cur = parse(read(key));
          let changed = false;
          const next: Saved = {};
          for (const [clip, list] of Object.entries(cur)) {
            next[clip] = list.map((r) => {
              if (r.taskId !== taskId) return r;
              const state: RealState = t.status === "succeeded" ? "succeeded" : t.status === "failed" || t.status === "expired" ? "failed" : t.status === "cancelled" ? "cancelled" : "running";
              const patch: Partial<Run> = { state, cost: t.status === "succeeded" ? t.costUsd : r.cost };
              if (t.videoUrl) { patch.videoUrl = t.videoUrl; patch.urlAt = clockNow(); }
              if (t.lastFrameUrl) patch.lastFrameUrl = t.lastFrameUrl;
              if (state === "failed" || state === "cancelled") patch.err = { code: t.errorCode ?? "", message: t.errorMessage ?? "Tác vụ không hoàn thành." };
              if (state !== "running" && !r.endedAt) patch.endedAt = clockNow();
              const merged = { ...r, ...patch };
              if (JSON.stringify(merged) !== JSON.stringify(r)) changed = true;
              return merged;
            });
          }
          if (changed) write(key, next);
        } catch { /* mất mạng thoáng qua: lần hỏi sau thử lại */ }
      }
    };
    void tick();
    const t = setInterval(() => void tick(), POLL_MS);
    return () => { alive = false; clearInterval(t); };
  }, [pollKey, key]);

  const start = useCallback((clip: string, o: { draft: boolean; model: ModelId; res: Resolution; dur: number; cost: number }) => {
    if (!project.id) return undefined;
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const run: Run = { id: `${clip}-R${list.length + 1}`, clip, version: list.length + 1, startedAt: clockNow(), ms: MOCK_MS, ...o };
    write(key, { ...cur, [clip]: [...list, run] });
    return run;
  }, [key, project.id]);

  /** Gửi thật lên BytePlus qua máy chủ. Ném Error (tiếng Việt) nếu máy chủ hoặc BytePlus từ chối. */
  const startReal = useCallback(async (clip: string, o: { draft: boolean; model: ModelId; res: Resolution; dur: number; cost: number }, payload: Omit<SendPayload, "versionNo">) => {
    const cur0 = parse(read(key));
    const version = (cur0[clip]?.length ?? 0) + 1;
    let res: Response;
    try {
      res = await fetch("/api/ark/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, versionNo: version }) });
    } catch {
      throw new Error("Không kết nối được máy chủ.");
    }
    if (!res.ok) throw new Error(await apiError(res));
    const t = (await res.json()) as TaskView;
    if (t.status === "failed") throw new Error(t.errorMessage || "BytePlus từ chối yêu cầu.");
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const run: Run = { id: `${clip}-R${list.length + 1}`, clip, version: list.length + 1, startedAt: clockNow(), ms: 0, ...o, real: true, taskId: t.id, state: "running", ...(o.draft ? { expiresAt: clockNow() + DRAFT_TTL_MS } : {}) };
    write(key, { ...cur, [clip]: [...list, run] });
    return run;
  }, [key]);

  /** Render bản cuối (1080p) từ một bản thử thật đã xong. Bản cuối giữ đúng nội dung bản thử. Ném Error (tiếng Việt) nếu bị từ chối. */
  const finalize = useCallback(async (clip: string, draftRunId: string, cost: number) => {
    const cur0 = parse(read(key));
    const d = (cur0[clip] ?? []).find((r) => r.id === draftRunId);
    if (!d?.taskId || !d.draft) throw new Error("Không thấy bản thử này.");
    let res: Response;
    try {
      res = await fetch(`/api/ark/tasks/${encodeURIComponent(d.taskId)}/final`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ versionNo: (cur0[clip]?.length ?? 0) + 1 }) });
    } catch {
      throw new Error("Không kết nối được máy chủ.");
    }
    if (!res.ok) throw new Error(await apiError(res));
    const t = (await res.json()) as TaskView;
    if (t.status === "failed") throw new Error(t.errorMessage || "BytePlus từ chối yêu cầu.");
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const run: Run = { id: `${clip}-R${list.length + 1}`, clip, version: list.length + 1, startedAt: clockNow(), ms: 0, draft: false, model: d.model, res: "1080p", dur: d.dur, cost, real: true, taskId: t.id, state: "running", draftOf: d.id };
    write(key, { ...cur, [clip]: [...list, run] });
    return run;
  }, [key]);

  /** Thay video clip bằng tệp người dùng đã tải lên máy chủ: thành lần chạy mới nhất của clip */
  const addUpload = useCallback((clip: string, t: { id: string; videoUrl: string | null }, o: { fileName: string; dur: number; res: Resolution }) => {
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const run: Run = { id: `${clip}-R${list.length + 1}`, clip, version: list.length + 1, startedAt: clockNow(), endedAt: clockNow(), ms: 0, draft: false, model: "2.5", res: o.res, dur: o.dur, cost: 0, real: true, taskId: t.id, state: "succeeded", videoUrl: t.videoUrl ?? undefined, urlAt: clockNow(), uploaded: true, fileName: o.fileName, confirmed: true };
    write(key, { ...cur, [clip]: [...list, run] });
    return run;
  }, [key]);

  /** Dùng lại một lần chạy cũ: đưa nó lên làm bản hiện tại của clip (không xóa bản nào) */
  const restore = useCallback((clip: string, runId: string) => {
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const r = list.find((x) => x.id === runId);
    if (!r) return;
    write(key, { ...cur, [clip]: [...list.filter((x) => x.id !== runId), r] });
  }, [key]);

  /** Người duyệt xác nhận khung cuối của lần chạy xong gần nhất (bản thật hoặc bản thử), để mở khóa clip kế */
  const confirm = useCallback((clip: string) => {
    const cur = parse(read(key));
    const list = cur[clip] ?? [];
    const t = clockNow();
    let idx = -1;
    list.forEach((r, i) => { if (stateOf(r, t) === "succeeded") idx = i; });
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
  const latestEnd = Object.values(runs).reduce((m, l) => (l.length ? Math.max(m, endOf(l[l.length - 1])) : m), 0);
  return { runs, now: anyRunning ? now : latestEnd + 1, anyRunning, start, startReal, finalize, confirm, clear, addUpload, restore };
}
