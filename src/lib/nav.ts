import {
  Activity, BookOpen, Clapperboard, Film, FileText, LayoutDashboard, LayoutGrid, Network, Scale, type LucideIcon,
} from "lucide-react";

import type { HelpKey } from "./help";

/** Mục cấp trên cùng, không thuộc dự án nào: nhìn và quản lý mọi phim. */
export const ROOT_NAV: NavItem = { href: "/projects", label: "Tất cả dự án", hint: "Quản lý mọi phim", icon: LayoutGrid, prefix: "/projects", help: "nav.projects" };

/** Menu trái: 9 mục. Mỗi mục có một dòng gợi ý để người mới biết dùng làm gì. */
export type NavItem = { href: string; label: string; hint: string; icon: LucideIcon; prefix: string; badge?: string; help: HelpKey; /** Không hiện ở menu trái (trang vẫn mở được bằng link) */ hidden?: boolean };

export const NAV: NavItem[] = [
  { href: "/", label: "Tổng quan", hint: "Tình hình dự án này", icon: LayoutDashboard, prefix: "/", help: "nav.overview" },
  { href: "/prepare/script", label: "Chuẩn bị", hint: "Kịch bản, ảnh, giọng", icon: FileText, prefix: "/prepare", help: "nav.prepare" },
  { href: "/canvas", label: "Canvas", hint: "Nối tài sản vào clip", icon: Network, prefix: "/canvas", help: "nav.canvas" },
  { href: "/clip/edit", label: "Clip", hint: "Soạn, shot, khung hình", icon: Clapperboard, prefix: "/clip", help: "nav.clip", hidden: true },
  { href: "/assemble", label: "Ghép và xuất", hint: "Dựng ra phim cuối", icon: Film, prefix: "/assemble", help: "nav.assemble" },
  { href: "/queue", label: "Hàng đợi API", hint: "Theo dõi lệnh gửi BytePlus", icon: Activity, prefix: "/queue", help: "nav.queue" },
  { href: "/notes/ledger", label: "Sổ chuẩn", hint: "Video thật, yêu cầu tập sau", icon: Scale, prefix: "/notes", help: "nav.notes", hidden: true },
  { href: "/guide", label: "Hướng dẫn", hint: "Quy trình dùng tool", icon: BookOpen, prefix: "/guide", help: "nav.guide" },
];

export type View = "compose" | "shots" | "prompt";
/** Trang Clip mặc định mở khung Soạn; link cũ với view=shots hoặc view=prompt vẫn chạy. */
export const parseView = (v: string | null): View => (v === "shots" || v === "prompt" ? v : "compose");

export type Tab = { label: string; href: string; view?: View; help: HelpKey };

/** Các tab bên trong từng mục. Trang Clip dùng chung một thanh tab và một bộ chọn clip. */
export const TABS = {
  prepare: [
    { label: "Kịch bản", href: "/prepare/script", help: "tab.script" },
    { label: "Tài sản và giọng", href: "/prepare/assets", help: "tab.assets" },
    { label: "Tạo ảnh", href: "/prepare/images", help: "tab.images" },
    { label: "Thông tin cố định", href: "/prepare/info", help: "tab.info" },
  ],
  clip: [
    { label: "Soạn", href: "/clip/edit", view: "compose", help: "tab.compose" },
    { label: "Shots", href: "/clip/edit", view: "shots", help: "tab.shots" },
    { label: "Prompt", href: "/clip/edit", view: "prompt", help: "tab.prompt" },
    { label: "Khung hình", href: "/clip/frames", help: "tab.frames" },
    { label: "Phiên bản", href: "/clip/versions", help: "tab.versions" },
    { label: "Xác nhận cuối clip", href: "/clip/confirm", help: "tab.confirm" },
  ],
  notes: [
    { label: "Sổ chuẩn và tập sau", href: "/notes/ledger", help: "tab.ledger" },
    { label: "Nhật ký", href: "/notes/log", help: "tab.log" },
  ],
} satisfies Record<string, Tab[]>;

export type Group = keyof typeof TABS;
export const GROUP_LABEL: Record<Group, string> = { prepare: "Chuẩn bị", clip: "Clip", notes: "Sổ chuẩn" };

export function groupOf(path: string): Group | null {
  if (path.startsWith("/prepare")) return "prepare";
  if (path.startsWith("/clip")) return "clip";
  if (path.startsWith("/notes")) return "notes";
  return null;
}

export function activeTab(path: string, view: string | null): Tab | undefined {
  const g = groupOf(path);
  if (!g) return undefined;
  const list = TABS[g] as Tab[];
  return list.find((t) => t.href === path && (t.view ? t.view === parseView(view) : true));
}

export function navFor(path: string): NavItem | undefined {
  return [ROOT_NAV, ...NAV].find((n) => (n.prefix === "/" ? path === "/" : path.startsWith(n.prefix)));
}
