import { Check, Cpu, Film, Upload, Clapperboard, ImageOff } from "lucide-react";
import { Poster } from "./ui";
import VideoFrame from "./VideoFrame";
import { FRAME_SOURCE_LABEL, SIZE_CLASS_LABEL, clipOfId, videoOf, type Frame, type FrameSource } from "@/lib/shots";
import { fmtT } from "@/lib/continuity";

const srcIcon: Record<FrameSource, typeof Film> = { extracted: Film, "api-last": Clapperboard, upload: Upload, "ai-angle": Cpu };

/** Khung hình chưa có (clip chưa chạy): ô nét đứt, giữ đúng tỉ lệ 9:16. */
export function EmptyFrame({ label = "Chưa có video", className = "" }: { label?: string; className?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong bg-surface-2/60 text-center text-[10.5px] text-subtle ${className}`} style={{ aspectRatio: "9 / 16" }}>
      <ImageOff size={14} />
      <span className="px-1 leading-tight">{label}</span>
    </div>
  );
}

type Props = {
  frame: Frame;
  /** số thứ tự trong gói reference (1, 2, 3…) nếu đang được chọn */
  order?: number;
  selected?: boolean;
  showMeta?: boolean;
  className?: string;
};

export default function FrameThumb({ frame, order, selected, showMeta = true, className = "" }: Props) {
  const Icon = srcIcon[frame.source];
  const clip = clipOfId(frame.shot);
  const hasVideo = !!videoOf(clip);
  const ring = `w-full transition ${selected ? "ring-2 !ring-accent" : ""}`;
  return (
    <div className={`relative ${className}`}>
      {hasVideo ? (
        // Góc phụ (AI) giả lập bằng ảnh lật ngang và đổi sắc nhẹ
        <VideoFrame clip={clip} t={frame.t} mirror={frame.source === "ai-angle"} className={ring} />
      ) : (
        <Poster name={frame.id} kind="frame" className={ring} />
      )}
      {showMeta && (
        <>
          <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-md bg-black/55 text-white/90 backdrop-blur-sm" title={FRAME_SOURCE_LABEL[frame.source]}>
            <Icon size={11} />
          </span>
          {frame.approved && (
            <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ok text-white shadow" title="Đã xác nhận">
              <Check size={12} strokeWidth={3} />
            </span>
          )}
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
            <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono text-[9.5px] text-white/90 backdrop-blur-sm">{fmtT(frame.t)}</span>
            <span className="rounded bg-black/55 px-1.5 py-0.5 text-[9.5px] font-medium text-white/90 backdrop-blur-sm">{SIZE_CLASS_LABEL[frame.sizeClass]}</span>
          </div>
        </>
      )}
      {order !== undefined && (
        <span className="pop absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-accent-ink shadow-[0_4px_10px_-2px_var(--accent)] ring-2 ring-surface">
          {order}
        </span>
      )}
    </div>
  );
}
