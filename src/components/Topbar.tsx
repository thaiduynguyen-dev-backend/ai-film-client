"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Bell, ChevronRight, Moon, Search, Sun, Wallet } from "lucide-react";
import { Kbd } from "./ui";
import { activeTab, navFor } from "@/lib/nav";
import { useWorkspace } from "@/lib/workspace";
import { useProjectSpent } from "@/lib/runs";
import { usd } from "@/lib/ark";

// Khóa mới: bỏ qua lựa chọn cũ còn lưu trong trình duyệt, mặc định luôn là giao diện trắng cam.
const KEY = "afs-theme";

export default function Topbar() {
  const path = usePathname();
  const { project, episode } = useWorkspace();
  const sp = useSearchParams();
  const spent = useProjectSpent();

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(KEY); } catch {}
    if (saved === "dark") document.documentElement.dataset.theme = "dark";
  }, []);

  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.classList.add("theme-anim");
    root.dataset.theme = next;
    window.setTimeout(() => root.classList.remove("theme-anim"), 500);
    try { localStorage.setItem(KEY, next); } catch {}
  };

  const section = navFor(path);
  const isRoot = path.startsWith("/projects");
  const tab = activeTab(path, sp.get("view"));

  return (
    <div className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b border-line bg-bg/70 px-8 backdrop-blur-xl">
      {/* thanh tiến trình mỗi lần đổi trang */}
      <div key={path} className="route-bar pointer-events-none absolute inset-x-0 -bottom-px h-[2px] bg-[linear-gradient(90deg,var(--accent-2),var(--accent))]" />

      <div className="flex items-center gap-1.5 text-[13px]">
        {!isRoot && (
          <>
            <span className="text-subtle">{project.name} · {episode}</span>
            <ChevronRight size={14} className="text-subtle" />
          </>
        )}
        <span className={tab ? "text-subtle" : "page-in font-medium"}>{section?.label ?? "Tổng quan"}</span>
        {tab && (
          <>
            <ChevronRight size={14} className="text-subtle" />
            <span key={tab.label} className="page-in font-medium">{tab.label}</span>
          </>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={() => window.dispatchEvent(new Event("open-palette"))}
          className="hidden h-9 w-64 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] text-subtle transition hover:border-line-strong hover:shadow-sm md:flex"
        >
          <Search size={15} />
          <span className="flex-1 text-left">Tìm trang, thao tác…</span>
          <Kbd>Ctrl K</Kbd>
        </button>

        <div className="hidden items-center gap-2 rounded-lg border border-line bg-surface px-3 py-1.5 text-[12.5px] sm:flex" title={`Tổng tiền ${spent.count} lần gửi thật đã chạy xong của dự án này, tính từ token BytePlus trả về (mô phỏng không tính). Không phải số dư tài khoản BytePlus.`}>
          <Wallet size={14} className="text-accent" />
          <span className="text-subtle">Đã tiêu</span>
          <span className="font-medium tabular-nums">{usd(spent.total)}</span>
        </div>

        <button onClick={toggle} className="group flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:text-fg active:scale-90" aria-label="Đổi giao diện sáng/tối">
          <Sun size={16} className="theme-sun transition-transform duration-500 group-hover:rotate-90" />
          <Moon size={16} className="theme-moon transition-transform duration-500 group-hover:-rotate-12" />
        </button>
        <button className="group relative flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition hover:text-fg active:scale-90" aria-label="Thông báo">
          <Bell size={16} className="origin-top transition-transform group-hover:rotate-12" />
          <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-err" />
          <span className="ping-soft absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-err" />
        </button>
      </div>
    </div>
  );
}
