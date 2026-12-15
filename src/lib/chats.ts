"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

/**
 * Cuộc chat với Agent. Lưu ở DB phía server (bảng agent_chats), mở được từ máy khác.
 * Client giữ một bản nhớ tạm để giao diện phản hồi ngay, rồi đồng bộ qua /api/agent/chats.
 */

export const STAGES = [
  { key: "script", label: "Kịch bản", desc: "Hỏi đáp, premise, bản đồ tập, viết tập", costly: false },
  { key: "assets", label: "Tài sản", desc: "Danh sách nhân vật, đạo cụ, địa điểm và prompt ảnh", costly: false },
  { key: "images", label: "Ảnh", desc: "Seedream tạo ảnh, Agent xem lại, chưa đạt thì tạo lại", costly: true },
  { key: "clips", label: "Prompt clip", desc: "Chia beat thành clip, viết prompt video, chạy kiểm", costly: false },
  { key: "video", label: "Video", desc: "Bản thử 480p, xem lại, rồi render 1080p", costly: true },
  { key: "export", label: "Ghép và xuất", desc: "Ghép bằng FFmpeg, lưu vào lịch sử xuất", costly: false },
] as const;

export type StageKey = (typeof STAGES)[number]["key"];
/** todo: chưa tới lượt · running: Agent đang làm · waiting: chờ bạn duyệt · done: đã duyệt */
export type StageStatus = "todo" | "running" | "waiting" | "done";

export type Premise = { title: string; hook: string };
export type ChatMessage = {
  id: string;
  role: "user" | "agent";
  text: string;
  at: number;
  /** Nút trả lời nhanh dưới tin của Agent */
  chips?: string[];
  /** Các hướng premise để chọn */
  premises?: Premise[];
  /** File Agent đã viết (kịch bản .md), tải về hoặc xem ngay trong chat */
  files?: { name: string; content: string }[];
  /** Tin của Agent: token và tiền của lượt gọi */
  inTok?: number;
  outTok?: number;
  usd?: number | null;
  model?: string;
};

export type Chat = {
  id: string;
  title: string;
  ratio: "9:16" | "16:9";
  /** `nhà_cung_cấp:mã_model`; rỗng là chạy mô phỏng */
  model: string;
  /** Skill nạp cho Agent; rỗng là không dùng skill */
  skill: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  /** Số tin thật (danh sách chỉ tải tin cuối) */
  messageCount: number;
  stages: Record<StageKey, { status: StageStatus; auto: boolean }>;
  /** Trần chi tiêu của cuộc chat (USD) và số đã chi */
  budget: number;
  spent: number;
  paused: boolean;
};

type Raw = Omit<Chat, "createdAt" | "updatedAt" | "messageCount"> & { createdAt: string; updatedAt: string; messageCount?: number };
const fromRaw = (r: Raw): Chat => ({ ...r, createdAt: Date.parse(r.createdAt), updatedAt: Date.parse(r.updatedAt), messageCount: r.messageCount ?? r.messages.length });

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/agent${path}`, { ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
  if (!res.ok) throw new Error(Array.isArray(body?.message) ? body!.message.join(", ") : (body?.message ?? `Lỗi ${res.status}`));
  return body as T;
}

// ----- Kho nhớ tạm -----
type State = { list: Chat[] | null; byId: Record<string, Chat>; error: string };
let state: State = { list: null, byId: {}, error: "" };
const subs = new Set<() => void>();
const set = (fn: (s: State) => State) => { state = fn(state); subs.forEach((f) => f()); };
const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb); }; };
const snap = () => state;
const server = () => state;

const upsert = (c: Chat) => set((s) => ({
  ...s,
  byId: { ...s.byId, [c.id]: c },
  list: s.list ? [c, ...s.list.filter((x) => x.id !== c.id)].sort((a, b) => b.updatedAt - a.updatedAt) : s.list,
}));

export async function loadChats() {
  try {
    const rows = await api<Raw[]>("/chats");
    set((s) => ({ ...s, list: rows.map(fromRaw), error: "" }));
  } catch (e) {
    set((s) => ({ ...s, list: s.list ?? [], error: (e as Error).message }));
  }
}

export async function loadChat(id: string) {
  try {
    upsert(fromRaw(await api<Raw>(`/chats/${id}`)));
  } catch (e) {
    set((s) => ({ ...s, error: (e as Error).message }));
  }
}

/** Tạo cuộc chat từ ý tưởng, Agent trả lời tin đầu rồi mới xong. Trả về mã để chuyển trang; lỗi thì ném ra. */
export type Attach = { name: string; content: string };

export async function createChat(idea: string, ratio: Chat["ratio"], opts: { mock?: boolean; skill?: string; files?: Attach[] } = {}): Promise<string> {
  const c = fromRaw(await api<Raw>("/chats", { method: "POST", body: JSON.stringify({ idea, ratio, mock: !!opts.mock, ...(opts.skill !== undefined ? { skill: opts.skill } : {}), ...(opts.files?.length ? { files: opts.files } : {}) }) }));
  upsert(c);
  return c.id;
}

/** Gửi tin và chờ Agent trả lời. Tin của bạn hiện ngay; lỗi thì tin hiện ra bị gỡ lại và ném lỗi. */
export async function sendMessage(id: string, text: string, files: Attach[] = []): Promise<void> {
  const before = state.byId[id];
  if (before) upsert({ ...before, messages: [...before.messages, { id: `tmp-${Date.now()}`, role: "user", text, at: Date.now(), ...(files.length ? { files } : {}) }] });
  try {
    upsert(fromRaw(await api<Raw>(`/chats/${id}/messages`, { method: "POST", body: JSON.stringify({ text, ...(files.length ? { files } : {}) }) })));
  } catch (e) {
    if (before) upsert(before);
    throw e;
  }
}

/** Sửa khâu, trần chi tiêu, dừng khẩn cấp, tên. Giao diện đổi ngay, server cập nhật sau. */
export async function patchChat(id: string, p: Partial<Pick<Chat, "stages" | "budget" | "paused" | "title" | "model" | "skill">>): Promise<void> {
  const before = state.byId[id];
  if (before) upsert({ ...before, ...p });
  try {
    upsert(fromRaw(await api<Raw>(`/chats/${id}`, { method: "PATCH", body: JSON.stringify(p) })));
  } catch (e) {
    if (before) upsert(before);
    throw e;
  }
}

export async function removeChat(id: string): Promise<void> {
  await api(`/chats/${id}`, { method: "DELETE" });
  set((s) => {
    const { [id]: _gone, ...rest } = s.byId;
    void _gone;
    return { ...s, byId: rest, list: s.list?.filter((c) => c.id !== id) ?? null };
  });
}

/** Danh sách cuộc chat của bạn, mới nhất trước. `loading` khi chưa tải xong lần đầu. */
export function useChats(): { chats: Chat[]; loading: boolean; error: string } {
  const s = useSyncExternalStore(subscribe, snap, server);
  useEffect(() => { void loadChats(); }, []);
  return { chats: s.list ?? [], loading: s.list === null, error: s.error };
}

/** Một cuộc chat; tải từ server khi mở. `null` và `loading=false` nghĩa là không thấy. */
export function useChat(id: string): { chat: Chat | null; loading: boolean; error: string } {
  const s = useSyncExternalStore(subscribe, snap, server);
  const chat = s.byId[id] ?? null;
  // Có bản nhớ tạm từ danh sách (chỉ tin cuối) thì vẫn tải đủ hội thoại
  const full = !!chat && chat.messages.length >= chat.messageCount;
  useEffect(() => { if (!full) void loadChat(id); }, [id, full]);
  return { chat, loading: !chat && !s.error, error: s.error };
}

export type ChatModel = { id: string; label: string; priceIn: number; priceOut: number };

/** Model Claude đã có khóa để chọn cho chat, và model mặc định (Haiku nếu có, không thì rẻ nhất). Rỗng nếu server chưa có khóa: chỉ chạy thử được. */
export type ChatSkill = { id: string; label: string };
export function useChatModels(): { models: ChatModel[]; skills: ChatSkill[]; model: string; loaded: boolean } {
  const [s, setS] = useState<{ models: ChatModel[]; skills: ChatSkill[]; model: string; loaded: boolean }>({ models: [], skills: [], model: "", loaded: false });
  useEffect(() => {
    let alive = true;
    fetch("/api/agent/status").then((r) => (r.ok ? r.json() : null)).then((d: { models?: { id: string; model: string; provider: string; ready: boolean; priceIn: number; priceOut: number }[]; skills?: ChatSkill[] } | null) => {
      if (!alive) return;
      const ready = (d?.models ?? []).filter((m) => m.provider === "anthropic" && m.ready).sort((a, b) => a.priceOut - b.priceOut);
      const models = ready.map((m) => ({ id: m.id, label: m.model.replace(/^claude-/, "").replace(/-(\d)-(\d)$/, " $1.$2").replace(/^./, (c) => c.toUpperCase()), priceIn: m.priceIn, priceOut: m.priceOut }));
      setS({ models, skills: d?.skills ?? [], model: (models.find((m) => /haiku/i.test(m.id)) ?? models[0])?.id ?? "", loaded: true });
    }).catch(() => alive && setS({ models: [], skills: [], model: "", loaded: true }));
    return () => { alive = false; };
  }, []);
  return s;
}

/** Khâu đang đứng: khâu đầu tiên chưa xong. */
export const currentStage = (c: Chat) => STAGES.find((s) => c.stages[s.key].status !== "done") ?? null;
