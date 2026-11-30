/* Số liệu tổng hợp theo dự án và tập, dùng cho trang "Tất cả dự án".
   Tính từ kịch bản đã nhập (lib/scriptImport.ts). Tập chưa nhập kịch bản thì là "Chưa bắt đầu". */
import { deriveEpisode } from "./episode";
import type { Stored } from "./scriptImport";
import type { Project } from "./workspace";

export type EpisodeSummary = {
  ep: string;
  state: "active" | "todo" | "done";
  progress: number;            // 0-100, theo số cổng đã qua
  stepLabel: string;           // bước hiện tại
  clips: number;
  done: number;
  blocked: number;
  todos: number;               // việc đang chờ người xử lý
  cost: number;
  updated: string;
};

/** Thời điểm tương đối: "5 phút trước". Đặt ở module (không trong component) vì dùng giờ hiện tại. */
export const ago = (t: number) => {
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return "vừa xong";
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} giờ trước` : `${Math.round(h / 24)} ngày trước`;
};

export function episodeSummary(project: Project, ep: string, imports: Record<string, Stored>): EpisodeSummary {
  const stored = imports[`${project.id}:${ep}`];
  if (!stored) return { ep, state: "todo", progress: 0, stepLabel: "Chưa nhập kịch bản", clips: 0, done: 0, blocked: 0, todos: 0, cost: 0, updated: "—" };
  const d = deriveEpisode(stored, project.ratio);
  const active = d.gates.find((g) => g.status === "active");
  const pendingImages = d.assets.length - d.imagesApproved;
  return {
    ep,
    state: d.progress >= d.gates.length ? "done" : "active",
    progress: Math.round((d.progress / d.gates.length) * 100),
    stepLabel: active?.label ?? "Hoàn tất",
    clips: d.clips.length,
    done: d.clips.filter((c) => c.status === "Thành công").length,
    blocked: d.clips.filter((c) => c.status === "Bị chặn").length,
    todos: (d.questionsLeft > 0 ? 1 : 0) + (pendingImages > 0 ? 1 : 0),
    cost: 0,
    updated: ago(stored.at),
  };
}

export function projectSummary(project: Project, imports: Record<string, Stored>) {
  const eps = project.episodes.map((ep) => episodeSummary(project, ep, imports));
  const started = eps.filter((e) => e.state !== "todo").length;
  const active = eps.filter((e) => e.state === "active").length;
  return {
    eps,
    started,
    active,
    progress: Math.round(eps.reduce((a, e) => a + e.progress, 0) / Math.max(1, eps.length)),
    todos: eps.reduce((a, e) => a + e.todos, 0),
    cost: eps.reduce((a, e) => a + e.cost, 0),
    clips: eps.reduce((a, e) => a + e.clips, 0),
  };
}

/** Việc cần người xử lý, gộp từ mọi dự án (hộp thư chung ở trang Tất cả dự án). */
export type InboxItem = { id: string; project: string; ep: string; text: string; sub: string; href: string; tone: "warn" | "err" | "info" };

export function buildInbox(projects: Project[], imports: Record<string, Stored>): InboxItem[] {
  const out: InboxItem[] = [];
  for (const p of projects) {
    for (const ep of p.episodes) {
      const stored = imports[`${p.id}:${ep}`];
      if (!stored) continue;
      const d = deriveEpisode(stored, p.ratio);
      const e = stored.data.check.errors;
      if (e > 0) out.push({ id: `${p.id}:${ep}:e`, project: p.id, ep, text: `Kịch bản ${ep} còn ${e} lỗi E`, sub: "Sửa kịch bản rồi nhập lại", href: "/prepare/script", tone: "err" });
      if (d.questionsLeft > 0) out.push({ id: `${p.id}:${ep}:q`, project: p.id, ep, text: `Trả lời ${d.questionsLeft} mục CẦN XÁC NHẬN`, sub: `Kịch bản ${ep}`, href: "/prepare/script", tone: "info" });
      const pending = d.assets.length - d.imagesApproved;
      if (pending > 0) out.push({ id: `${p.id}:${ep}:a`, project: p.id, ep, text: `Duyệt ${pending} ảnh còn lại`, sub: "Chặn viết prompt video cho tập này", href: "/prepare/assets", tone: "warn" });
    }
  }
  return out;
}
