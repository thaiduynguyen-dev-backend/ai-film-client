"use client";

import { useMemo, useSyncExternalStore } from "react";

/**
 * Cuộc chat với Agent (GIAO DIỆN MẪU): lưu ở localStorage của trình duyệt, chưa nối server và chưa gọi model nào.
 * Dữ liệu và các khâu ở đây là khung để dựng giao diện; khi nối Agent thật thì thay phần lưu bằng DB phía server.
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
};

export type Chat = {
  id: string;
  title: string;
  ratio: "9:16" | "16:9";
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  /** Bước hỏi đáp hiện tại của kịch bản mẫu */
  step: number;
  stages: Record<StageKey, { status: StageStatus; auto: boolean }>;
  /** Trần chi tiêu mỗi tập (USD) và số đã chi */
  budget: number;
  spent: number;
  paused: boolean;
};

const KEY = "afs-chats";
const EVENT = "afs-chats-change";
const uid = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random()));

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
};
const read = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };
const write = (list: Chat[]) => {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* đầy bộ nhớ hoặc bị chặn: bỏ qua */ }
  window.dispatchEvent(new Event(EVENT));
};
const parse = (raw: string): Chat[] => { try { return raw ? (JSON.parse(raw) as Chat[]) : []; } catch { return []; } };

export const newMessage = (m: Omit<ChatMessage, "id" | "at">): ChatMessage => ({ id: uid(), at: Date.now(), ...m });

const freshStages = (): Chat["stages"] => ({
  script: { status: "running", auto: false },
  assets: { status: "todo", auto: false },
  images: { status: "todo", auto: false },
  clips: { status: "todo", auto: false },
  video: { status: "todo", auto: false },
  export: { status: "todo", auto: false },
});

/** Tên cuộc chat: dòng đầu của ý tưởng, tối đa 48 ký tự. */
const titleOf = (idea: string) => idea.trim().split(/\r?\n/)[0].slice(0, 48).trim() || "Cuộc chat mới";

/** Tạo cuộc chat mới từ ý tưởng; trả về mã để chuyển trang. Agent mở đầu bằng câu hỏi khởi động (xem chatMock). */
export function createChat(idea: string, ratio: Chat["ratio"], opening: Omit<ChatMessage, "id" | "at">): string {
  const now = Date.now();
  const chat: Chat = {
    id: uid(), title: titleOf(idea), ratio, createdAt: now, updatedAt: now, step: 0,
    messages: [newMessage({ role: "user", text: idea.trim() }), newMessage(opening)],
    stages: freshStages(), budget: 5, spent: 0, paused: false,
  };
  write([chat, ...parse(read())]);
  return chat.id;
}

export const patchChat = (id: string, fn: (c: Chat) => Chat) => {
  write(parse(read()).map((c) => (c.id === id ? { ...fn(c), updatedAt: Date.now() } : c)));
};
export const removeChat = (id: string) => write(parse(read()).filter((c) => c.id !== id));

export function useChats(): Chat[] {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => parse(raw).sort((a, b) => b.updatedAt - a.updatedAt), [raw]);
}
export function useChat(id: string): Chat | null {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  return useMemo(() => parse(raw).find((c) => c.id === id) ?? null, [raw, id]);
}

/** Khâu đang đứng: khâu đầu tiên chưa xong. */
export const currentStage = (c: Chat) => STAGES.find((s) => c.stages[s.key].status !== "done") ?? null;
