"use client";

import { useEffect } from "react";
import { ChevronLeft } from "lucide-react";

const KEY = "afs-sb";

function toggleSidebar() {
  const root = document.documentElement;
  const collapsed = root.dataset.sb === "collapsed";
  if (collapsed) delete root.dataset.sb;
  else root.dataset.sb = "collapsed";
  try { localStorage.setItem(KEY, collapsed ? "0" : "1"); } catch {}
}

/** Nút tròn nằm đè lên mép phải sidebar. Phím tắt: Ctrl/Cmd + B. */
export default function SidebarToggle() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <button
      data-sb-toggle
      onClick={toggleSidebar}
      aria-label="Thu gọn / mở rộng thanh điều hướng"
      title="Thu gọn / mở rộng (Ctrl+B)"
      className="sb-toggle absolute -right-3.5 top-1/2 z-50 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-line-strong bg-surface text-muted shadow-[0_4px_14px_-4px_rgb(20_24_45/0.35)]"
    >
      <ChevronLeft size={15} strokeWidth={2.4} className="sb-chevron" />
    </button>
  );
}
