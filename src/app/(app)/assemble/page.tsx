"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Check, Download, Film, Loader2, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useEpisode } from "@/lib/episode";
import { MOCK_VIDEO } from "@/lib/runs";
import { useWorkspace } from "@/lib/workspace";
import { trimmedLen, useTrims } from "@/lib/trims";

export default function Assemble() {
  const { clips, tap } = useEpisode();
  const { project } = useWorkspace();
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [cur, setCur] = useState("");
  const [playing, setPlaying] = useState(false);
  const [exp, setExp] = useState<{ state: "idle" | "running" | "done"; pct: number }>({ state: "idle", pct: 0 });
  const video = useRef<HTMLVideoElement>(null);
  const toast = useToast();
  const { trims } = useTrims();

  const withVideo = clips.filter((c) => c.run?.videoUrl);

  // Chưa clip nào chạy xong: chưa ghép được. Hiện thứ tự clip dự kiến.
  if (withVideo.length === 0) {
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
            Clip chạy xong và được xác nhận khung cuối thì mới ghép được. Thứ tự clip dự kiến của tập: {clips.map((c) => c.id).join(" → ")} (khoảng {planned} giây).
          </p>
          <Link href="/canvas" className="mt-5 inline-flex"><Btn variant="primary">Mở Canvas để tạo clip</Btn></Link>
        </div>
      </Page>
    );
  }

  const confirmed = clips.filter((c) => c.run?.fullConfirmed).length;
  const ready = withVideo.length === clips.length && confirmed === clips.length;
  const draftOnly = clips.filter((c) => c.run && !c.run.fullDone).map((c) => c.id);
  const total = Math.round(clips.reduce((s, c) => s + trimmedLen(c.dur, trims[c.id]), 0));
  const curId = cur || withVideo[0].id;
  const idx = clips.findIndex((c) => c.id === curId);
  const current = clips[idx];

  const go = (id: string, play: boolean) => {
    setCur(id);
    setPlaying(play);
  };
  const step = (d: number) => go(clips[Math.min(clips.length - 1, Math.max(0, idx + d))].id, playing);
  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) { void v.play(); setPlaying(true); } else { v.pause(); setPlaying(false); }
  };
  // Hết clip thì sang clip kế có video; hết phim thì dừng
  const onEnded = () => {
    const next = clips.slice(idx + 1).find((c) => c.run?.videoUrl);
    if (next) go(next.id, true);
    else setPlaying(false);
  };

  // Ghép và xuất (mô phỏng): chạy tiến độ vài giây rồi cho tải file mẫu
  const exportFilm = () => {
    setExp({ state: "running", pct: 0 });
    let p = 0;
    const t = setInterval(() => {
      p += 12;
      if (p >= 100) {
        clearInterval(t);
        setExp({ state: "done", pct: 100 });
        toast({ title: "Đã ghép xong (mô phỏng)", desc: "File xuất là video mẫu, chưa phải phim thật.", tone: "success" });
      } else setExp({ state: "running", pct: p });
    }, 350);
  };
  const fileName = `${project.name.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "film"}_T${tap ?? 1}.mp4`;

  return (
    <Page>
      <PageHeader icon={Film} help="nav.assemble"
        eyebrow="Bước cuối"
        title="Ghép tập và xuất"
        desc="Sắp xếp clip, chọn phiên bản đã duyệt, ghép cắt cứng bằng FFmpeg. Video xuất luôn sạch, không burn-in phụ đề."
        actions={
          <Btn variant="primary" icon={exp.state === "running" ? Loader2 : Film} disabled={!ready || exp.state === "running"} onClick={exportFilm}>
            {exp.state === "running" ? `Đang ghép… ${exp.pct}%` : `Ghép và xuất ${fileName}`}
          </Btn>
        }
      />

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-4 py-2.5 text-[12.5px] text-warn">
        <b className="font-semibold">Chế độ mô phỏng:</b> các clip là video giả, việc ghép bằng FFmpeg chưa nối. Dùng để xem luồng từ tạo clip tới xuất tập.
      </div>

      {exp.state === "done" && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-ok/30 bg-ok/10 px-4 py-3 text-[13px] text-ok">
          <Check size={16} />
          <span className="font-medium">Đã ghép {clips.length} clip, khoảng {total} giây (mô phỏng).</span>
          <a href={MOCK_VIDEO} download={fileName} className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-surface px-3 py-1.5 font-medium text-fg ring-1 ring-line-strong transition hover:ring-accent"><Download size={14} /> Tải {fileName}</a>
          <Link href="/notes/ledger" className="inline-flex items-center gap-1.5 rounded-lg bg-surface px-3 py-1.5 font-medium text-fg ring-1 ring-line-strong transition hover:ring-accent">Ghi Sổ chuẩn và yêu cầu tập sau</Link>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        {/* Player */}
        <div className="space-y-3">
          <div className="surface rounded-2xl p-3">
            <div className="relative overflow-hidden rounded-lg bg-black">
              {current.run?.videoUrl ? (
                <video
                  key={curId}
                  ref={video}
                  src={current.run.videoUrl}
                  autoPlay={playing}
                  playsInline
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onEnded={onEnded}
                  onLoadedMetadata={(e) => { const t = trims[curId]; if (t) e.currentTarget.currentTime = t[0]; }}
                  onTimeUpdate={(e) => { const t = trims[curId]; if (t && e.currentTarget.currentTime >= t[1] - 0.03 && !e.currentTarget.paused) onEnded(); }}
                  className="aspect-[9/16] w-full object-cover"
                />
              ) : (
                <div className="grid aspect-[9/16] w-full place-items-center text-[12px] text-white/60">Clip này chưa có video</div>
              )}
              <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between text-[11px] text-white/85">
                <span className="font-mono">{current.id}</span><span>{current.run?.draft ? "bản thử" : `${current.dur}s`}</span>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-center gap-2">
              <Btn variant="ghost" size="sm" icon={SkipBack} onClick={() => step(-1)} aria-label="Clip trước" />
              <Btn variant="secondary" size="sm" icon={playing ? Pause : Play} onClick={toggle}>{playing ? "Tạm dừng" : "Xem thử"}</Btn>
              <Btn variant="ghost" size="sm" icon={SkipForward} onClick={() => step(1)} aria-label="Clip sau" />
            </div>
          </div>
          {!ready && (
            <div className="rounded-xl border border-warn/30 bg-warn/5 p-3.5 text-[13px] text-warn">
              {withVideo.length < clips.length ? `Còn ${clips.length - withVideo.length} clip chưa tạo.` : `Còn ${clips.length - confirmed} clip chưa xác nhận khung cuối.`} Xong hết thì mới ghép được.
            </div>
          )}
          {ready && draftOnly.length > 0 && (
            <div className="rounded-xl border border-warn/30 bg-warn/5 p-3.5 text-[13px] text-warn">{draftOnly.join(", ")} mới chỉ có bản thử 480p. Khi chạy thật nên tạo bản thật trước khi xuất.</div>
          )}
        </div>

        <div className="space-y-5">
          {/* Timeline */}
          <Card title="Timeline" help="card.timeline" desc="Cắt cứng trong cùng cảnh · chiều rộng theo thời lượng" right={<span className="text-xs tabular-nums text-subtle">Tổng ~{total}s</span>}>
            <div className="px-5 pb-5">
              <div className="flex gap-1">
                {clips.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => go(c.id, false)}
                    style={{ flex: c.dur } as React.CSSProperties}
                    className={`relative min-w-0 overflow-hidden rounded-lg p-1 text-left transition-shadow ${c.id === curId ? "ring-2 ring-accent" : "ring-1 ring-line hover:ring-line-strong"} ${c.run?.fullConfirmed ? "bg-ok/10" : "bg-surface-3"}`}
                  >
                    <div className="relative h-10 overflow-hidden rounded-md bg-surface-3">
                      {c.run?.videoUrl && <video src={c.run.videoUrl} muted preload="metadata" className="h-full w-full object-cover" />}
                    </div>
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
                  <li key={c.id} className="flex items-center gap-4 px-5 py-3">
                    <span className="w-4 text-xs tabular-nums text-subtle">{i + 1}</span>
                    <div className="h-12 w-7 shrink-0 overflow-hidden rounded bg-surface-3">
                      {c.run?.videoUrl && <video src={c.run.videoUrl} muted preload="metadata" className="h-full w-full object-cover" />}
                    </div>
                    <div className="flex-1">
                      <div className="font-mono text-[13.5px] font-medium">{c.id}</div>
                      <div className="text-xs text-subtle">{c.scene} · {c.dur}s</div>
                    </div>
                    <select
                      value={picked[c.id] ?? c.versions}
                      disabled={c.versions === 0}
                      onChange={(e) => setPicked((s) => ({ ...s, [c.id]: Number(e.target.value) }))}
                      className="h-8 rounded-lg border border-line-strong bg-surface-2 px-2 text-[13px] outline-none transition focus:border-accent disabled:opacity-50"
                    >
                      {c.versions === 0 ? <option>—</option> : Array.from({ length: c.versions }, (_, k) => <option key={k} value={k + 1}>V{k + 1}</option>)}
                    </select>
                    {c.run?.fullConfirmed ? <Badge tone="ok">Sẵn sàng</Badge> : c.run ? <Badge tone="warn">Chờ xác nhận</Badge> : <Badge tone="idle">Chưa tạo</Badge>}
                  </li>
                ))}
              </ul>
            </Card>

            <div className="space-y-5">
              <Card title="Thông số xuất" help="card.export">
                <dl className="divide-y divide-line text-[13px]">
                  {[["Khung hình", project.ratio], ["Codec", "H.264 / AAC"], ["Chuẩn hóa", "Độ phân giải, fps, loudness"], ["Chuyển cảnh", "Cắt cứng"], ["Phụ đề", "Không burn-in"]].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3 px-5 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right">{v}</dd></div>
                  ))}
                </dl>
              </Card>
              <Card title="Đầu ra" pad>
                <ul className="space-y-2 text-[13px]">
                  {[fileName, "Poster", "Metadata dự án", "xlsx cuối"].map((x) => (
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
