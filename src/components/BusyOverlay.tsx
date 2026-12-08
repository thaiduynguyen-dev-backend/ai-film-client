"use client";

import { createPortal } from "react-dom";
import { Loader2 } from "lucide-react";

/** Vòng xoay giữa màn hình khi đang chờ máy chủ (chặn bấm tiếp). */
export default function BusyOverlay({ show, title, desc }: { show: boolean; title: string; desc?: string }) {
  if (!show || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/45 backdrop-blur-[2px]" role="alert" aria-busy="true" aria-live="assertive">
      <div className="flex w-[300px] flex-col items-center rounded-2xl border border-line-strong bg-surface px-6 py-7 text-center shadow-[0_30px_80px_-20px_rgb(20_24_45/0.55)]">
        <span className="relative grid h-16 w-16 place-items-center">
          <span className="absolute inset-0 rounded-full border-4 border-accent/15" />
          <Loader2 size={64} strokeWidth={1.6} className="absolute animate-spin text-accent" />
        </span>
        <div className="mt-4 text-[15px] font-semibold">{title}</div>
        {desc && <div className="mt-1 text-[12.5px] leading-snug text-muted">{desc}</div>}
      </div>
    </div>,
    document.body,
  );
}
