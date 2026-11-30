"use client";

import { useState } from "react";
import { Download, Film, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Poster } from "@/components/ui";
import VideoFrame from "@/components/VideoFrame";
import { videoOf } from "@/lib/shots";
import { useToast } from "@/components/Toast";
import { useEpisode } from "@/lib/episode";

export default function Assemble() {
  const { clips } = useEpisode();
  const [picked, setPicked] = useState<Record<string, number>>(() => Object.fromEntries(clips.map((c) => [c.id, c.versions])));
  const [cur, setCur] = useState(() => clips[0]?.id ?? "");
  const [playing, setPlaying] = useState(false);
  const toast = useToast();

  // Chưa có clip nào có video thật: chưa ghép được. Hiện thứ tự clip dự kiến thay vì trình phát giả.
  if (!clips.some((c) => videoOf(c.id))) {
    const planned = clips.reduce((sum, c) => sum + c.dur, 0);
    return (
      <Page>
        <PageHeader icon={Film} help="nav.assemble"
          eyebrow="Bước cuối"
          title="Ghép tập và xuất"
          desc="Sắp xếp clip, chọn phiên bản đã duyệt, ghép cắt cứng bằng FFmpeg. Video xuất luôn sạch, không burn-in phụ đề."
        />
        <div className="surface rounded-2xl px-8 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><Film size={26} /></div>
          <h2 className="mt-5 text-[20px] font-semibold tracking-tight">Chưa có video nào để ghép</h2>
          <p className="mx-auto mt-2 max-w-[520px] text-[14px] text-muted">
            Clip chạy xong và được duyệt thì mới ghép được. Thứ tự clip dự kiến của tập: {clips.map((c) => c.id).join(" → ")} (khoảng {planned} giây).
          </p>
        </div>
      </Page>
    );
  }

  const ready = clips.every((c) => c.status === "Thành công");
  const total = clips.reduce((s, c) => s + c.dur, 0);
  const idx = clips.findIndex((c) => c.id === cur);
  const current = clips[idx];

  const step = (d: number) => setCur(clips[Math.min(clips.length - 1, Math.max(0, idx + d))].id);
  // Clip chạy hết thì sang clip kế, hết phim thì dừng
  const onEnded = () => {
    if (idx < clips.length - 1) setCur(clips[idx + 1].id);
    else setPlaying(false);
  };
  const dur = { animationDuration: `${current.dur}s`, animationTimingFunction: "linear" } as React.CSSProperties;

  return (
    <Page>
      <PageHeader icon={Film} help="nav.assemble"
        eyebrow="Bước cuối"
        title="Ghép tập và xuất"
        desc="Sắp xếp clip, chọn phiên bản đã duyệt, ghép cắt cứng bằng FFmpeg. Video xuất luôn sạch, không burn-in phụ đề."
        actions={
          <Btn variant="primary" icon={Film} disabled={!ready} onClick={() => toast({ title: "Đang ghép film.mp4", desc: "Cắt cứng, chuẩn hóa H.264/AAC và loudness.", tone: "info" })}>
            Ghép và xuất film.mp4
          </Btn>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        {/* Player */}
        <div className="space-y-3">
          <div className="surface rounded-2xl p-3">
            <div className="relative">
              <div key={cur} className="page-in">{videoOf(current.id) ? <VideoFrame clip={current.id} t={1.5} className="w-full" /> : <Poster name={current.id} kind="frame" className="w-full" />}</div>
              <button
                onClick={() => setPlaying((p) => !p)}
                className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/30 backdrop-blur-md transition hover:scale-110 hover:bg-white/25 active:scale-95"
                aria-label={playing ? "Tạm dừng" : "Phát"}
              >
                {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="ml-0.5" />}
              </button>
              <div className="absolute inset-x-3 bottom-3 flex items-center justify-between text-[11px] text-white/85">
                <span className="font-mono">{current.id}</span><span>{current.dur}s</span>
              </div>
              {playing && (
                <div className="absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-b-lg bg-white/20">
                  <div key={cur} className="grow-x h-full bg-white/90" style={dur} />
                </div>
              )}
            </div>
            <div className="mt-3 flex items-center justify-center gap-2">
              <Btn variant="ghost" size="sm" icon={SkipBack} onClick={() => step(-1)} aria-label="Clip trước" />
              <Btn variant="secondary" size="sm" icon={playing ? Pause : Play} onClick={() => setPlaying((p) => !p)}>{playing ? "Tạm dừng" : "Xem thử"}</Btn>
              <Btn variant="ghost" size="sm" icon={SkipForward} onClick={() => step(1)} aria-label="Clip sau" />
            </div>
          </div>
          {!ready && <div className="reveal rounded-xl border border-warn/30 bg-warn/5 p-3.5 text-[13px] text-warn" style={{ "--i": 3 } as React.CSSProperties}>Còn clip chưa thành công nên chưa thể ghép.</div>}
        </div>

        <div className="space-y-5">
          {/* Timeline */}
          <Card title="Timeline" help="card.timeline" desc="Cắt cứng trong cùng cảnh · chiều rộng theo thời lượng" right={<span className="text-xs tabular-nums text-subtle">Tổng ~{total}s</span>}>
            <div className="px-5 pb-5">
              <div className="flex gap-1">
                {clips.map((c, i) => (
                  <button
                    key={c.id}
                    onClick={() => { setCur(c.id); }}
                    style={{ flex: c.dur, "--d": `${i * 90}ms` } as React.CSSProperties}
                    className={`grow-x relative min-w-0 overflow-hidden rounded-lg p-1 text-left transition-shadow ${c.id === cur ? "ring-2 ring-accent" : "ring-1 ring-line hover:ring-line-strong"} ${c.status === "Thành công" ? "bg-ok/10" : "bg-surface-3"}`}
                  >
                    {playing && c.id === cur && (
                      <div key={cur} className="grow-x absolute inset-y-0 left-0 w-full bg-accent/25" style={dur} onAnimationEnd={onEnded} />
                    )}
                    <div className="relative h-10 rounded-md" style={{ background: "linear-gradient(135deg, color-mix(in srgb, var(--accent) 35%, transparent), color-mix(in srgb, var(--accent-2) 25%, transparent))" }} />
                    <div className="relative truncate px-1 pt-1 font-mono text-[10.5px] text-muted">{c.id}</div>
                  </button>
                ))}
              </div>
              <div className="mt-2 flex justify-between font-mono text-[10px] text-subtle"><span>0s</span><span>{Math.round(total / 2)}s</span><span>{total}s</span></div>
            </div>
          </Card>

          <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
            <Card title="Phiên bản từng clip" help="card.clipVersions">
              <ul className="divide-y divide-line">
                {clips.map((c, i) => (
                  <li key={c.id} className="reveal flex items-center gap-4 px-5 py-3" style={{ "--i": i + 3 } as React.CSSProperties}>
                    <span className="w-4 text-xs tabular-nums text-subtle">{i + 1}</span>
                    <Poster name={c.id} kind="frame" className="w-8" />
                    <div className="flex-1">
                      <div className="font-mono text-[13.5px] font-medium">{c.id}</div>
                      <div className="text-xs text-subtle">{c.scene} · {c.dur}s</div>
                    </div>
                    <select
                      value={picked[c.id]}
                      onChange={(e) => setPicked((s) => ({ ...s, [c.id]: Number(e.target.value) }))}
                      className="h-8 rounded-lg border border-line-strong bg-surface-2 px-2 text-[13px] outline-none transition focus:border-accent"
                    >
                      {Array.from({ length: c.versions }, (_, k) => <option key={k} value={k + 1}>V{k + 1}</option>)}
                    </select>
                    {c.status === "Thành công" ? <Badge tone="ok">Sẵn sàng</Badge> : <Badge tone="warn">{c.status}</Badge>}
                  </li>
                ))}
              </ul>
            </Card>

            <div className="space-y-5">
              <Card title="Thông số xuất" help="card.export">
                <dl className="divide-y divide-line text-[13px]">
                  {[["Khung hình", "9:16"], ["Codec", "H.264 / AAC"], ["Chuẩn hóa", "Độ phân giải, fps, loudness"], ["Chuyển cảnh", "Cắt cứng"], ["Phụ đề", "Không burn-in"]].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 px-5 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>
                  ))}
                </dl>
              </Card>
              <Card title="Đầu ra" pad>
                <ul className="space-y-2 text-[13px]">
                  {["film.mp4", "Poster", "Metadata dự án", "xlsx cuối"].map((x) => (
                    <li key={x} className="group flex items-center gap-2 text-muted transition hover:text-fg"><Download size={13} className="text-subtle transition group-hover:translate-y-0.5 group-hover:text-accent" />{x}</li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}
