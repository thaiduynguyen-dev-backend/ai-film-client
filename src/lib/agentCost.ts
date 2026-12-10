"use client";

import { useCallback, useSyncExternalStore } from "react";

export type Price = { in: number; out: number; read: number; write: number; factor: number };
export type CostModel = { key: string; label: string; id: string; note: string };

/** Giá Claude API, USD mỗi triệu token. Nguồn: tài liệu model của Anthropic (tra 10/12/2026), đối chiếu lại với trang giá chính thức. */
export const MODELS: CostModel[] = [
  { key: "fable", label: "Fable 5.2", id: "claude-fable-5-2", note: "Mạnh nhất, luôn bật thinking" },
  { key: "opus", label: "Opus 5.5", id: "claude-opus-5-5", note: "Mặc định của tool" },
  { key: "sonnet", label: "Sonnet 5.5", id: "claude-sonnet-5-5", note: "Cân bằng giá và chất lượng" },
  { key: "haiku", label: "Haiku 5.5", id: "claude-haiku-5-5", note: "Rẻ nhất. Giá cache là ước tính, tokenizer đếm nhiều hơn khoảng 30%" },
];
export const DEFAULT_PRICES: Record<string, Price> = {
  fable: { in: 8, out: 40, read: 0.2, write: 10, factor: 1 },
  opus: { in: 4, out: 20, read: 0.2, write: 5, factor: 1 },
  sonnet: { in: 2, out: 10, read: 0.1, write: 2.5, factor: 1 },
  haiku: { in: 0.1, out: 0.5, read: 0.005, write: 0.125, factor: 1.3 },
};

export type CostState = {
  sys: number;       // token system + skill, lặp lại mỗi lần gọi
  brief: number;     // token ý tưởng + yêu cầu
  out: number;       // token kịch bản mỗi lần
  think: number;     // % token suy nghĩ cộng thêm
  rounds: number;    // số vòng sửa
  rev: number;       // token review đưa vào bản sửa
  runs: number;      // tập mỗi ngày
  days: number;      // ngày mỗi tháng
  cache: boolean;
  budget: number;    // ngân sách tháng (USD)
  gptIn: number;     // giá ChatGPT $/M (nhập tay)
  gptOut: number;
  gptInTok: number;  // token mỗi lần review
  gptOutTok: number;
  prices: Record<string, Price>;
  /** Model khác (ví dụ của OpenAI) do người dùng nhập tên và giá, tính như không có cache */
  custom: { label: string; in: number; out: number }[];
};

export const DEFAULTS: CostState = {
  sys: 12000, brief: 1500, out: 6000, think: 30, rounds: 2, rev: 1000, runs: 10, days: 26, cache: true, budget: 200,
  gptIn: 0, gptOut: 0, gptInTok: 7500, gptOutTok: 1000, prices: DEFAULT_PRICES, custom: [],
};

export type Cost = { run: number; day: number; month: number; noCache: number; tin: number; tout: number; calls: number };

/** Chi phí Claude cho một model: 1 lần viết + `rounds` lần sửa. */
export function claudeCost(s: CostState, p: Price): Cost {
  const calls = 1 + s.rounds;
  const k = p.factor;
  const tin = ((s.sys + s.brief) + s.rounds * (s.sys + s.brief + s.out + s.rev)) * k;
  const tout = calls * s.out * (1 + s.think / 100) * k;
  const sys = s.sys * k;
  const noCache = (tin * p.in + tout * p.out) / 1e6;
  const cached = ((tin - sys * calls) * p.in + sys * p.write + sys * (calls - 1) * p.read + tout * p.out) / 1e6;
  const run = s.cache ? cached : noCache;
  return { run, day: run * s.runs, month: run * s.runs * s.days, noCache, tin, tout, calls };
}

/** Token đưa vào mỗi lần review: ý tưởng + kịch bản vừa viết + lời dặn của người review (khoảng 500). Tự suy ra từ các thanh bên trái. */
export const REVIEW_PROMPT = 500;
export const reviewInTok = (s: CostState) => s.brief + s.out + REVIEW_PROMPT;

/** Chi phí review bằng OpenAI: mỗi vòng sửa có một lần review. Giá chưa nhập thì bằng 0. */
export const gptCost = (s: CostState) => (s.rounds * (reviewInTok(s) * s.gptIn + s.gptOutTok * s.gptOut)) / 1e6;

const KEY = "afs-agent-cost";
const EVENT = "afs-agent-cost-change";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
};
const read = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };

/** Trạng thái của màn hình tính chi phí, nhớ trên máy này. */
export function useCostState(): [CostState, (p: Partial<CostState>) => void, () => void] {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  let saved: Partial<CostState> = {};
  try { saved = raw ? (JSON.parse(raw) as Partial<CostState>) : {}; } catch { saved = {}; }
  const state: CostState = { ...DEFAULTS, ...saved, prices: { ...DEFAULT_PRICES, ...(saved.prices ?? {}) } };
  const set = useCallback((p: Partial<CostState>) => {
    let cur: Partial<CostState> = {};
    try { cur = JSON.parse(read() || "{}") as Partial<CostState>; } catch { cur = {}; }
    try { localStorage.setItem(KEY, JSON.stringify({ ...cur, ...p })); } catch { /* bị chặn lưu thì chỉ giữ tới khi tải lại */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const reset = useCallback(() => {
    try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [state, set, reset];
}
