"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useAssetUrl } from "@/lib/assetImages";

/** Xem ảnh tài sản đủ khung, không bị cắt. Đóng bằng nút X hoặc Esc (bấm ra ngoài không đóng). */
export default function ImageLightbox({ imageKey, name, onClose }: { imageKey: string; name: string; onClose: () => void }) {
  const url = useAssetUrl(imageKey);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Xem ảnh ${name}`} className="fixed inset-0 z-[85] grid place-items-center bg-black/80 p-6 backdrop-blur-[2px]">
      <button onClick={onClose} aria-label="Đóng" className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/80"><X size={20} /></button>
      <div className="absolute left-1/2 top-5 -translate-x-1/2 rounded-md bg-black/60 px-3 py-1 font-mono text-[12px] text-white">{name} · Esc để đóng</div>
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt={name} className="max-h-[88vh] max-w-[94vw] rounded-lg object-contain shadow-2xl" />
        : <div className="shimmer h-[50vh] w-[50vw] rounded-lg bg-surface-3" aria-label="Đang tải ảnh" />}
    </div>,
    document.body,
  );
}
