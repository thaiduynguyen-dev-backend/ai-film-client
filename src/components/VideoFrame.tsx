"use client";

import { useEffect, useRef } from "react";
import { videoOf } from "@/lib/shots";

/**
 * Khung hình tĩnh lấy từ video của clip tại giây t (dữ liệu mock dùng video thật trong /public/mock).
 * Bản thật sẽ dùng ảnh JPEG đã cắt bằng FFmpeg và lưu trên R2, thay đúng chỗ này.
 */
export default function VideoFrame({
  clip, t, caption, mirror = false, ratio = "9 / 16", className = "",
}: { clip: string; t: number; caption?: string; mirror?: boolean; ratio?: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const src = videoOf(clip);

  // Kéo thanh chọn mốc: đổi giây thì nhảy tới đúng khung
  useEffect(() => {
    const v = ref.current;
    if (v && v.readyState >= 1) v.currentTime = t;
  }, [t]);

  if (!src) return null;
  return (
    <div className={`relative overflow-hidden rounded-lg bg-black ${className}`} style={{ aspectRatio: ratio }}>
      <video
        ref={ref}
        src={`${src}#t=${t.toFixed(2)}`}
        muted
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => { e.currentTarget.currentTime = t; }}
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${mirror ? "-scale-x-100 hue-rotate-[18deg]" : ""}`}
      />
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/10" />
      {caption && (
        <span className="absolute bottom-1.5 left-1.5 rounded bg-black/55 px-1.5 py-0.5 font-mono text-[9.5px] text-white/90 backdrop-blur-sm">{caption}</span>
      )}
    </div>
  );
}
