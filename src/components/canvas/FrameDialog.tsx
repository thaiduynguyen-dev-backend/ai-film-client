"use client";

import { Camera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Btn } from "@/components/ui";

/** Chọn vị trí bất kỳ trong video để chụp khung hình: kéo thanh thời gian rồi bấm Chụp. */
export default function FrameDialog({ clip, url, busy, onShoot, onClose }: { clip: string; url: string; busy: boolean; onShoot: (t: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [t, setT] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/45 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div role="dialog" aria-label={`Chụp khung hình ${clip}`} className="w-[360px] max-w-full rounded-2xl border border-line-strong bg-surface p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">Chụp khung hình · {clip}</h3>
          <button onClick={onClose} aria-label="Đóng" className="grid h-7 w-7 place-items-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
        </div>
        <video ref={ref} src={url} crossOrigin="anonymous" muted playsInline controls onTimeUpdate={(e) => setT(e.currentTarget.currentTime)} className="mx-auto max-h-[52vh] rounded-xl bg-black" />
        <p className="mt-2 text-center text-[12px] text-muted">Tua tới khung muốn lấy (kéo thanh dưới video, hoặc dừng ở khung đó) rồi bấm Chụp. Đang ở <b className="font-mono text-fg">{t.toFixed(2)}s</b>.</p>
        <div className="mt-3 flex justify-end gap-2">
          <Btn size="sm" onClick={onClose}>Hủy</Btn>
          <Btn size="sm" variant="primary" icon={Camera} disabled={busy} onClick={() => { ref.current?.pause(); onShoot(ref.current?.currentTime ?? t); }}>{busy ? "Đang chụp..." : "Chụp khung này"}</Btn>
        </div>
      </div>
    </div>
  );
}
