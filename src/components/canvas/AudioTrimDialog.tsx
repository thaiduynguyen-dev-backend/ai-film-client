"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Pause, Play, Scissors, X } from "lucide-react";
import { Btn } from "@/components/ui";
import { useAssetUrl } from "@/lib/assetImages";
import { toWav } from "@/lib/audioCut";

const fmt = (s: number) => `${s.toFixed(2)}s`;

/**
 * Cắt ngắn audio của một giọng: chọn điểm đầu và điểm cuối trên sóng âm, nghe thử, rồi lưu thành file WAV mới thay file cũ.
 * Cắt ngay trên trình duyệt, không gọi server nào ngoài bước tải file mới lên. Chỉ đóng bằng nút hoặc Esc.
 */
export default function AudioTrimDialog({ name, fileKey, onClose, onSave }: { name: string; fileKey: string; onClose: () => void; onSave: (f: File) => Promise<void> }) {
  const url = useAssetUrl(fileKey);
  const [buf, setBuf] = useState<AudioBuffer | null>(null);
  const [err, setErr] = useState("");
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const cvs = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);

  useEffect(() => {
    if (!url) return;
    let alive = true;
    (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`tải file lỗi ${res.status}`);
        const ab = await res.arrayBuffer();
        const ctx = ctxRef.current ?? new AudioContext();
        ctxRef.current = ctx;
        const decoded = await ctx.decodeAudioData(ab);
        if (!alive) return;
        setBuf(decoded);
        setStart(0);
        setEnd(decoded.duration);
      } catch (e) {
        if (alive) setErr(`Không đọc được audio để cắt: ${(e as Error).message}. Có thể trình duyệt bị chặn tải file từ kho lưu trữ; thử tải file về, cắt bằng phần mềm khác rồi tải lên lại.`);
      }
    })();
    return () => { alive = false; };
  }, [url]);

  useEffect(() => () => { try { srcRef.current?.stop(); } catch { /* đã dừng */ } void ctxRef.current?.close(); }, []);

  const peaks = useMemo(() => {
    if (!buf) return [];
    const d = buf.getChannelData(0);
    const bins = 400;
    const step = Math.max(1, Math.floor(d.length / bins));
    return Array.from({ length: bins }, (_, i) => {
      let m = 0;
      for (let j = i * step; j < Math.min(d.length, (i + 1) * step); j += Math.max(1, Math.floor(step / 40))) m = Math.max(m, Math.abs(d[j]));
      return m;
    });
  }, [buf]);

  useEffect(() => {
    const c = cvs.current;
    if (!c || !buf) return;
    const g = c.getContext("2d");
    if (!g) return;
    const w = c.width, h = c.height;
    g.clearRect(0, 0, w, h);
    const x0 = (start / buf.duration) * w, x1 = (end / buf.duration) * w;
    peaks.forEach((p, i) => {
      const x = (i / peaks.length) * w;
      const inside = x >= x0 && x <= x1;
      g.fillStyle = inside ? "#2f8cff" : "rgba(140,150,170,0.35)";
      const bh = Math.max(2, p * h * 0.95);
      g.fillRect(x, (h - bh) / 2, Math.max(1, w / peaks.length - 1), bh);
    });
  }, [peaks, start, end, buf]);

  const stop = () => { try { srcRef.current?.stop(); } catch { /* đã dừng */ } setPlaying(false); };
  const play = () => {
    if (!buf || !ctxRef.current) return;
    stop();
    const ctx = ctxRef.current;
    void ctx.resume();
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.connect(ctx.destination);
    s.onended = () => setPlaying(false);
    s.start(0, start, Math.max(0.05, end - start));
    srcRef.current = s;
    setPlaying(true);
  };

  /** Bỏ khoảng lặng ở đầu và cuối (biên độ dưới ngưỡng nhỏ), chừa một chút đệm */
  const autoTrim = () => {
    if (!buf) return;
    const th = 0.02, pad = 0.05;
    let first = buf.length, last = 0;
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > th) { first = Math.min(first, i); break; }
      for (let i = d.length - 1; i >= 0; i--) if (Math.abs(d[i]) > th) { last = Math.max(last, i); break; }
    }
    if (last <= first) return;
    stop();
    setStart(Math.max(0, first / buf.sampleRate - pad));
    setEnd(Math.min(buf.duration, last / buf.sampleRate + pad));
  };

  const len = Math.max(0, end - start);
  const changed = !!buf && (start > 0.01 || end < buf.duration - 0.01);
  const save = async () => {
    if (!buf || len < 0.1) return;
    setSaving(true);
    try {
      stop();
      await onSave(new File([toWav(buf, start, end)], `${name}.wav`, { type: "audio/wav" }));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div role="dialog" aria-modal="true" aria-label={`Cắt audio ${name}`} className="w-full max-w-[560px] overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_30px_80px_-20px_rgb(20_24_45/0.55)]">
        <div className="flex items-start gap-3 px-6 pb-3 pt-5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent"><Scissors size={19} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold leading-snug">Cắt ngắn audio {name}</h2>
            <p className="mt-0.5 text-[12.5px] text-muted">Kéo hai thanh để chọn đoạn giữ lại. Lưu xong thay file cũ bằng bản đã cắt (WAV).</p>
          </div>
          <button onClick={onClose} aria-label="Đóng" className="rounded-md p-1 text-subtle transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
        </div>

        <div className="px-6 pb-4">
          {err ? <p className="rounded-lg bg-err/10 px-3 py-2 text-[12.5px] text-err">{err}</p>
            : !buf ? <div className="grid h-[110px] place-items-center text-muted"><Loader2 className="animate-spin" size={20} /></div>
            : (
              <>
                <canvas ref={cvs} width={520} height={110} className="h-[110px] w-full rounded-lg bg-surface-2" />
                <div className="mt-3 space-y-2 text-[12.5px]">
                  <label className="flex items-center gap-3"><span className="w-12 text-muted">Đầu</span>
                    <input type="range" min={0} max={buf.duration} step={0.01} value={start} onChange={(e) => { stop(); setStart(Math.min(Number(e.target.value), Math.max(0, end - 0.1))); }} className="flex-1" />
                    <span className="w-14 text-right tabular-nums">{fmt(start)}</span></label>
                  <label className="flex items-center gap-3"><span className="w-12 text-muted">Cuối</span>
                    <input type="range" min={0} max={buf.duration} step={0.01} value={end} onChange={(e) => { stop(); setEnd(Math.max(Number(e.target.value), Math.min(buf.duration, start + 0.1))); }} className="flex-1" />
                    <span className="w-14 text-right tabular-nums">{fmt(end)}</span></label>
                </div>
                <p className="mt-2 text-[12px] text-subtle">Gốc {fmt(buf.duration)} · giữ lại <b className="font-semibold text-fg">{fmt(len)}</b>{changed ? ` (bớt ${fmt(buf.duration - len)})` : ""}</p>
              </>
            )}
        </div>

        <div className="flex items-center justify-between gap-2.5 border-t border-line bg-surface-2/40 px-6 py-3.5">
          <div className="flex gap-2">
            <Btn size="sm" variant="ghost" icon={playing ? Pause : Play} disabled={!buf} onClick={playing ? stop : play}>{playing ? "Dừng" : "Nghe đoạn đã chọn"}</Btn>
            <Btn size="sm" variant="ghost" disabled={!buf} onClick={autoTrim} title="Cắt khoảng lặng ở đầu và cuối">Bỏ khoảng lặng</Btn>
          </div>
          <div className="flex gap-2">
            <Btn variant="ghost" onClick={onClose}>Hủy</Btn>
            <Btn variant="primary" icon={saving ? Loader2 : Scissors} disabled={!buf || !changed || len < 0.1 || saving} onClick={() => void save()}>{saving ? "Đang lưu…" : "Lưu bản cắt"}</Btn>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
