/* Số liệu tổng hợp theo dự án và tập, dùng cho trang "Tất cả dự án".
   Hiện chỉ Reverse · T1 có dữ liệu mẫu (lấy từ các dữ liệu mock khác); còn lại là chưa bắt đầu. */
import { assets, clips, gates } from "./mock";
import { initialTasks } from "./shots";
import type { Project } from "./workspace";

export type EpisodeSummary = {
  ep: string;
  state: "active" | "todo" | "done";
  progress: number;            // 0-100, theo số cổng duyệt đã qua
  stepLabel: string;           // bước hiện tại
  clips: number;
  done: number;
  blocked: number;
  todos: number;               // việc đang chờ người xử lý
  cost: number;
  updated: string;
};


/** Số liệu mẫu để xem bố cục trang Tất cả dự án khi có nhiều phim. Chưa có dữ liệu chi tiết phía sau. */
const SAMPLE: Record<string, Record<string, Partial<EpisodeSummary>>> = {
  "hao-mon": {
    T1: { state: "done", progress: 100, stepLabel: "Hoàn tất", clips: 9, done: 9, cost: 24.6, todos: 0, updated: "2 ngày trước" },
    T2: { state: "active", progress: 60, stepLabel: "Chạy clip", clips: 8, done: 4, cost: 11.2, todos: 2, updated: "hôm qua" },
    T3: { state: "active", progress: 20, stepLabel: "Duyệt ảnh", clips: 0, done: 0, cost: 0.9, todos: 1, updated: "3 giờ trước" },
  },
  "me-cung": {
    T1: { state: "active", progress: 45, stepLabel: "Soạn prompt", clips: 6, done: 2, blocked: 1, cost: 6.3, todos: 3, updated: "1 giờ trước" },
  },
};

export function episodeSummary(project: Project, ep: string): EpisodeSummary {
  const sample = SAMPLE[project.id]?.[ep];
  if (sample) return { ep, state: "todo", progress: 0, stepLabel: "Chưa bắt đầu", clips: 0, done: 0, blocked: 0, todos: 0, cost: 0, updated: "—", ...sample };
  if (project.id !== "reverse" || ep !== "T1") {
    return { ep, state: "todo", progress: 0, stepLabel: "Chưa bắt đầu", clips: 0, done: 0, blocked: 0, todos: 0, cost: 0, updated: "—" };
  }
  const doneGates = gates.filter((g) => g.status === "done").length;
  const active = gates.find((g) => g.status === "active");
  const pendingImages = assets.filter((a) => a.status !== "Đã duyệt").length;
  const pendingFrames = 1;
  const blocked = clips.filter((c) => c.status === "Bị chặn").length;
  return {
    ep, state: "active",
    progress: Math.round((doneGates / gates.length) * 100),
    stepLabel: active?.label ?? "Đang làm",
    clips: clips.length,
    done: clips.filter((c) => c.status === "Thành công").length,
    blocked,
    todos: (pendingImages > 0 ? 1 : 0) + pendingFrames + blocked + 1, // ảnh chờ duyệt, khung cuối, clip bị chặn, câu hỏi xác nhận
    cost: initialTasks.filter((t) => t.status !== "cancelled").reduce((a, t) => a + t.cost, 0),
    updated: "10 phút trước",
  };
}

export function projectSummary(project: Project) {
  const eps = project.episodes.map((ep) => episodeSummary(project, ep));
  const started = eps.filter((e) => e.state !== "todo").length;
  const active = eps.filter((e) => e.state === "active").length;
  return {
    eps,
    started,
    active,
    progress: Math.round(eps.reduce((a, e) => a + e.progress, 0) / eps.length),
    todos: eps.reduce((a, e) => a + e.todos, 0),
    cost: eps.reduce((a, e) => a + e.cost, 0),
    clips: eps.reduce((a, e) => a + e.clips, 0),
  };
}

/** Việc cần người xử lý, gộp từ mọi dự án (hộp thư chung ở trang Tất cả dự án). */
export type InboxItem = { id: string; project: string; ep: string; text: string; sub: string; href: string; tone: "warn" | "err" | "info" };
export const inbox: InboxItem[] = [
  { id: "i1", project: "reverse", ep: "T1", text: "Duyệt 4 ảnh còn lại", sub: "Chặn viết prompt video cho tập này", href: "/prepare/assets", tone: "warn" },
  { id: "i2", project: "reverse", ep: "T1", text: "Xác nhận khung cuối T1C02", sub: "Mở khóa clip T1C03", href: "/clip/confirm?clip=T1C02", tone: "warn" },
  { id: "i3", project: "reverse", ep: "T1", text: "T1C05 bị chặn kiểm duyệt", sub: "Áp cả bộ bản nhẹ cùng lúc", href: "/clip/edit?clip=T1C05&view=prompt", tone: "err" },
  { id: "i4", project: "reverse", ep: "T1", text: "Trả lời 1 mục CẦN XÁC NHẬN", sub: "Kết tập: ĐIỂM NỐI", href: "/prepare/script", tone: "info" },
];
