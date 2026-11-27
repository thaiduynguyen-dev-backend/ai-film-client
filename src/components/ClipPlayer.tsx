"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { SkipForward, X } from "lucide-react";
import { Btn } from "./ui";

/**
 * Trình phát video của clip. startAt âm nghĩa là tính từ cuối (ví dụ -0.04 dừng ở khung cuối).
 * endButton thêm nút "Về khung cuối" để người duyệt xem đúng khung cuối thật.
 */
export function ClipPlayer({
  src, startAt = 0, autoPlay = false, endButton = false, className = "",
}: { src: string; startAt?: number; autoPlay?: boolean; endButton?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const seekStart = (v: HTMLVideoElement) => {
    if (startAt < 0) v.currentTime = Math.max(0, v.duration + startAt);
    else if (startAt > 0) v.currentTime = startAt;
  };
  // Video có thể đã tải xong metadata trước khi React gắn sự kiện (render phía server): xử lý ngay khi gắn.
  useEffect(() => {
    const v = ref.current;
    if (v && v.readyState >= 1) seekStart(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toEnd = () => {
    const v = ref.current;
    if (!v) return;
    v.pause();
    v.currentTime = Math.max(0, v.duration - 0.04);
  };
  return (
    <div className={className}>
      <video
        ref={ref}
        src={src}
        controls
        playsInline
        preload="metadata"
        autoPlay={autoPlay}
        onLoadedMetadata={(e) => seekStart(e.currentTarget)}
        className="aspect-video w-full rounded-lg bg-black object-contain"
      />
      {endButton && (
        <Btn size="sm" className="mt-2 w-full" icon={SkipForward} onClick={toEnd}>Về khung cuối</Btn>
      )}
    </div>
  );
}

/** Hộp thoại xem video của một clip. */
export function VideoDialog({ open, onClose, src, title }: { open: boolean; onClose: () => void; src: string; title: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="overlay-in fixed inset-0 z-[80] flex items-start justify-center bg-[rgb(10_12_24/0.6)] px-4 pt-[8vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className="palette-in w-full max-w-[760px] rounded-2xl border border-line-strong bg-surface p-4 shadow-[0_40px_90px_-30px_rgb(10_12_24/0.7)]"
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold">{title}</h3>
          <button onClick={onClose} aria-label="Đóng" className="rounded-lg p-1.5 text-subtle transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
        </div>
        <ClipPlayer src={src} autoPlay />
      </div>
    </div>,
    document.body,
  );
}
