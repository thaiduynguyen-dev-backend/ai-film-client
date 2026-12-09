"use client";

import { Camera, Check, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Scissors, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Trim } from "@/lib/trims";

const THUMBS = 16;
const MIN_GAP = 0.5;
/** Seedance xuất 24 khung/giây */
const FPS = 24;
const fmt = (t: number) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${(t % 60).toFixed(t % 60 < 9.995 ? 2 : 1).padStart(5, "0")}`;

/**
 * Trình xem video: xem, chụp khung hình tại vị trí đang dừng, và cắt ngắn bằng hai tay nắm trên dải khung hình.
 * Cắt không phá video gốc: chỉ lưu đoạn giữ lại, Ghép và xuất sẽ phát đúng đoạn đó.
 */
export default function VideoEditor({ clip, url, trim, busy, onShoot, onTrim, onClose }: {
  clip: string;
  url: string;
  trim?: Trim;
  busy: boolean;
  onShoot: (t: number) => void;
  onTrim: (t: Trim | null) => void;
  onClose: () => void;
}) {
  const vid = useRef<HTMLVideoElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<"in" | "out" | "head" | null>(null);
  const [dur, setDur] = useState(0);
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rng, setRng] = useState<Trim | null>(null);
  const [thumbs, setThumbs] = useState<string[]>([]);

  const saved: Trim = trim ?? [0, dur];
  const [a, b] = rng ?? saved;
  const changed = dur > 0 && (Math.abs(a - saved[0]) > 0.01 || Math.abs(b - saved[1]) > 0.01);
  const isFull = a < 0.02 && b > dur - 0.02;

  useEffect(() => {
    // Esc chỉ đóng trình xem (lớp trên cùng), không đóng luôn bảng soạn clip phía sau
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  // Dải khung hình: chụp THUMBS khung đều nhau của video để làm nền thanh thời gian
  useEffect(() => {
    if (!dur) return;
    let alive = true;
    const v = document.createElement("video");
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.preload = "auto";
    v.src = url;
    const seek = (t: number) => new Promise<void>((res) => { v.onseeked = () => res(); v.currentTime = t; });
    (async () => {
      try {
        await new Promise<void>((res, rej) => { v.onloadeddata = () => res(); v.onerror = () => rej(new Error("video")); });
        const h = 72;
        const w = Math.max(1, Math.round((v.videoWidth / v.videoHeight) * h));
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        const g = c.getContext("2d");
        if (!g) return;
        const out: string[] = [];
        for (let i = 0; i < THUMBS && alive; i++) {
          await seek(Math.min(dur - 0.05, ((i + 0.5) / THUMBS) * dur));
          g.drawImage(v, 0, 0, w, h);
          out.push(c.toDataURL("image/jpeg", 0.6));
          if (alive && (i === THUMBS - 1 || i % 4 === 3)) setThumbs([...out]);
        }
      } catch { /* không đọc được khung thì thanh thời gian chỉ là nền trơn */ }
    })();
    return () => { alive = false; v.removeAttribute("src"); v.load(); };
  }, [url, dur]);

  const at = useCallback((clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || !dur) return 0;
    return Math.min(dur, Math.max(0, ((clientX - r.left) / r.width) * dur));
  }, [dur]);

  const seekTo = (t: number) => { if (vid.current) vid.current.currentTime = t; setCur(t); };

  const startDrag = (kind: "in" | "out" | "head", e: React.PointerEvent) => {
    e.stopPropagation();
    drag.current = kind;
    track.current?.setPointerCapture(e.pointerId);
    if (kind === "head") { vid.current?.pause(); seekTo(at(e.clientX)); }
  };
  const move = (e: React.PointerEvent) => {
    const k = drag.current;
    if (!k) return;
    const t = at(e.clientX);
    if (k === "head") seekTo(t);
    else if (k === "in") { const na = Math.min(t, b - MIN_GAP); setRng([Math.max(0, na), b]); seekTo(Math.max(0, na)); }
    else { const nb = Math.max(t, a + MIN_GAP); setRng([a, Math.min(dur, nb)]); seekTo(Math.min(dur, nb)); }
  };
  const up = () => { drag.current = null; };

  // Kéo từng khung: dừng phát rồi nhích 1 khung (Shift: 10 khung)
  const step = useCallback((frames: number) => {
    const v = vid.current;
    if (!v) return;
    v.pause();
    const t = Math.min(v.duration || dur, Math.max(0, Math.round(v.currentTime * FPS) / FPS + frames / FPS));
    v.currentTime = t;
    setCur(t);
  }, [dur]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      step((e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  const toggle = () => {
    const v = vid.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < a || v.currentTime >= b - 0.05) v.currentTime = a;
      void v.play();
    } else v.pause();
  };
  // Phát chỉ trong đoạn giữ lại
  const onTime = (t: number) => {
    setCur(t);
    if (!drag.current && t >= b - 0.03 && vid.current && !vid.current.paused) { vid.current.pause(); vid.current.currentTime = b; setCur(b); }
  };

  const pct = (t: number) => (dur ? `${(t / dur) * 100}%` : "0%");

  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-[3px]" onClick={onClose}>
      <div role="dialog" aria-label={`Xem, chụp và cắt ${clip}`} className="flex max-h-full w-[min(560px,100%)] flex-col rounded-2xl bg-[#17140f] p-4 text-white shadow-2xl ring-1 ring-white/10" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">{clip} <span className="font-normal text-white/50">· xem, từng khung, chụp, cắt đoạn</span></h3>
          <button onClick={onClose} aria-label="Đóng" className="grid h-7 w-7 place-items-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"><X size={16} /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          <video
            ref={vid}
            src={url}
            crossOrigin="anonymous"
            playsInline
            loop={false}
            onLoadedMetadata={(e) => { setDur(e.currentTarget.duration); if (trim) e.currentTarget.currentTime = trim[0]; }}
            onTimeUpdate={(e) => onTime(e.currentTarget.currentTime)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onClick={toggle}
            className="mx-auto max-h-[52vh] cursor-pointer rounded-xl bg-black"
          />
        </div>

        <div className="mt-3 rounded-xl bg-white/[0.06] p-3">
          <div
            ref={track}
            className="relative h-14 touch-none select-none overflow-hidden rounded-lg bg-black/50"
            onPointerDown={(e) => startDrag("head", e)}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <div className="absolute inset-0 flex">
              {thumbs.length ? thumbs.map((s, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={s} alt="" draggable={false} className="h-full min-w-0 flex-1 object-cover" />
              )) : <div className="shimmer h-full w-full" />}
            </div>
            {/* Phần bị cắt bỏ được làm tối */}
            <div className="pointer-events-none absolute inset-y-0 left-0 bg-black/70" style={{ width: pct(a) }} />
            <div className="pointer-events-none absolute inset-y-0 right-0 bg-black/70" style={{ width: dur ? `${((dur - b) / dur) * 100}%` : "0%" }} />
            <div className="pointer-events-none absolute inset-y-0 border-y-2 border-[var(--accent)]" style={{ left: pct(a), width: dur ? `${((b - a) / dur) * 100}%` : "0%" }} />
            <button aria-label="Điểm bắt đầu" onPointerDown={(e) => startDrag("in", e)} className="absolute inset-y-0 w-3 cursor-ew-resize rounded-l-md bg-[var(--accent)]" style={{ left: pct(a) }}><span className="mx-auto block h-5 w-0.5 rounded bg-white/80" /></button>
            <button aria-label="Điểm kết thúc" onPointerDown={(e) => startDrag("out", e)} className="absolute inset-y-0 w-3 -translate-x-full cursor-ew-resize rounded-r-md bg-[var(--accent)]" style={{ left: pct(b) }}><span className="mx-auto block h-5 w-0.5 rounded bg-white/80" /></button>
            <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow" style={{ left: pct(cur) }} />
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <button onClick={toggle} aria-label={playing ? "Tạm dừng" : "Phát"} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 transition hover:bg-white/20">{playing ? <Pause size={14} /> : <Play size={14} />}</button>
            <button onClick={() => step(-1)} aria-label="Lùi 1 khung" title="Lùi 1 khung (←, Shift = 10 khung)" className="-mr-1.5 grid h-8 w-7 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white"><ChevronLeft size={16} /></button>
            <button onClick={() => step(1)} aria-label="Tiến 1 khung" title="Tiến 1 khung (→, Shift = 10 khung)" className="-ml-1 grid h-8 w-7 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white"><ChevronRight size={16} /></button>
            <span className="font-mono text-[12.5px] tabular-nums text-white/80">{fmt(cur)} / {fmt(dur)} <span className="text-white/45">· khung {Math.round(cur * FPS)}</span></span>
            <button onClick={() => { vid.current?.pause(); onShoot(vid.current?.currentTime ?? cur); }} disabled={busy || !dur} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3.5 text-[13px] font-medium transition hover:bg-white/20 disabled:opacity-50">
              <Camera size={14} /> {busy ? "Đang chụp..." : "Chụp"}
            </button>
            <button onClick={() => { onTrim(isFull ? null : [a, b]); onClose(); }} disabled={!changed} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-[13px] font-semibold text-[var(--accent-ink)] transition hover:brightness-110 disabled:bg-white/10 disabled:text-white/35">
              <Check size={14} /> Xác nhận
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[12px] text-white/60">
            <Scissors size={13} />
            {isFull
              ? <span>Kéo hai đầu thanh cam để cắt ngắn. Đang giữ nguyên {dur ? dur.toFixed(1) : "…"} giây.</span>
              : <span>Giữ từ <b className="font-mono text-white">{a.toFixed(1)}s</b> đến <b className="font-mono text-white">{b.toFixed(1)}s</b>, còn <b className="font-mono text-white">{(b - a).toFixed(1)}s</b> (video gốc không bị mất).</span>}
            {(!isFull || trim) && (
              <button onClick={() => { setRng([0, dur]); seekTo(0); }} className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-white/70 transition hover:bg-white/10 hover:text-white"><RotateCcw size={12} /> Bỏ cắt</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
