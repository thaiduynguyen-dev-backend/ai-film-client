"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** Xem video đủ khung ngay trong trang. Đóng bằng nút X hoặc Esc (bấm ra ngoài không đóng). */
export default function VideoModal({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[85] grid place-items-center bg-black/80 p-6 backdrop-blur-[2px]">
      <button onClick={onClose} aria-label="Đóng" className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/80"><X size={20} /></button>
      <div className="absolute left-1/2 top-5 -translate-x-1/2 rounded-md bg-black/60 px-3 py-1 font-mono text-[12px] text-white">{title} · Esc để đóng</div>
      <video src={url} controls autoPlay playsInline className="max-h-[88vh] max-w-[94vw] rounded-lg bg-black shadow-2xl" />
    </div>,
    document.body,
  );
}
