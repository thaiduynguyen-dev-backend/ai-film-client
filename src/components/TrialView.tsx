"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ArrowDown, Check, Film, Pause, Play, RefreshCw, SkipBack, SkipForward, TriangleAlert, Waypoints } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader } from "@/components/ui";
import { useEpisode } from "@/lib/episode";
import { joinId, useTrial } from "@/lib/trial";
import { trimmedLen, useTrims } from "@/lib/trims";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const withT = (url: string, t: number) => `${url}#t=${Math.max(0, t).toFixed(2)}`;

/**
 * Ghép thử: phát nối các clip đã chạy xong, xem từng mối nối, đánh dấu ổn hoặc lệch.
 * embedded: nhúng trong Canvas (không có tiêu đề trang, link sửa clip đóng hộp trước khi chuyển).
 */
export default function TrialView({ embedded = false, onLeave }: { embedded?: boolean; onLeave?: () => void }) {
  const { clips } = useEpisode();
  const { trims } = useTrims();
  const { off, joins, toggle, setOnly, mark } = useTrial();

  const all = useMemo(() => clips.filter((c) => c.run?.videoUrl), [clips]);
  const seq = useMemo(() => all.filter((c) => !off.has(c.id)), [all, off]);
  // Khoảng giữ lại của từng clip trong bản ghép: theo đoạn cắt nếu có, không thì cả video
  const range = (id: string, dur: number): [number, number] => trims[id] ?? [0, dur];
  const lens = seq.map((c) => trimmedLen(c.dur, trims[c.id]));
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
  const total = lens.reduce((a, b) => a + b, 0);

  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0); // giây trong clip hiện tại (thời gian của video)
  const video = useRef<HTMLVideoElement>(null);
  const seekTo = useRef<number | null>(null);
  const cur = seq[Math.min(idx, Math.max(0, seq.length - 1))];
  const curIdx = cur ? seq.indexOf(cur) : -1;
  const [a0, a1] = cur ? range(cur.id, cur.dur) : [0, 0];
  const overall = curIdx >= 0 ? starts[curIdx] + Math.max(0, Math.min(pos, a1) - a0) : 0;
  const next = curIdx >= 0 ? seq[curIdx + 1] : undefined;

  const goto = (i: number, at: number | null, play: boolean) => {
    const same = i === curIdx;
    seekTo.current = at;
    setIdx(i);
    setPlaying(play);
    const v = video.current;
    if (same && v) {
      if (at !== null) v.currentTime = at;
      if (play) void v.play(); else v.pause();
    }
  };
  const toggleP = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) { void v.play(); setPlaying(true); } else { v.pause(); setPlaying(false); }
  };
  const advance = () => {
    if (curIdx + 1 < seq.length) goto(curIdx + 1, null, true);
    else { setPlaying(false); video.current?.pause(); }
  };
  const scrub = (t: number) => {
    let i = starts.findIndex((s, k) => t >= s && t < s + lens[k]);
    if (i < 0) i = seq.length - 1;
    const c = seq[i];
    goto(i, range(c.id, c.dur)[0] + (t - starts[i]), playing);
  };
  /** Phát từ vài giây cuối clip a để xem đúng chỗ nối sang clip b */
  const playJoin = (i: number) => {
    const c = seq[i];
    const [s, e] = range(c.id, c.dur);
    goto(i, Math.max(s, e - 2.5), true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (all.length === 0) {
    const box = (
      <div className="surface rounded-2xl px-8 py-12 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><Film size={26} /></div>
        <h2 className="mt-5 text-[20px] font-semibold tracking-tight">Chưa có clip nào để ghép thử</h2>
        <p className="mx-auto mt-2 max-w-[520px] text-[14px] text-muted">Clip nào chạy xong thì ghép thử được, không cần xác nhận khung cuối và không tốn tiền.</p>
        {!embedded && <Link href="/canvas" className="mt-5 inline-flex"><Btn variant="primary">Mở Canvas để tạo clip</Btn></Link>}
      </div>
    );
    return embedded ? box : (
      <Page>
        <PageHeader icon={Waypoints} help="nav.continuity" eyebrow="Toàn tập" title="Ghép thử" desc="Lắp các clip lại với nhau để xem chỗ nối trước khi quyết định tạo lại." />
        {box}
      </Page>
    );
  }

  const pairs = seq.slice(0, -1).map((c, i) => ({ a: c, b: seq[i + 1], i, id: joinId(c.id, seq[i + 1].id) }));
  const bad = pairs.filter((p) => joins[p.id] === "bad").length;
  const okN = pairs.filter((p) => joins[p.id] === "ok").length;
  const missing = clips.filter((c) => !c.run?.videoUrl).length;

  const tag = pairs.length ? <Badge tone={bad ? "err" : okN === pairs.length ? "ok" : "idle"}>{bad ? `${bad} mối nối lệch` : `${okN}/${pairs.length} mối nối đã xem`}</Badge> : undefined;
  const body = (
    <>
      <div className={`grid gap-5 ${embedded ? "md:grid-cols-[240px_1fr]" : "lg:grid-cols-[320px_1fr]"}`}>
        {/* Player */}
        <div className="space-y-3 self-start lg:sticky lg:top-0">
          <div className="surface rounded-2xl p-3">
            <div className="relative overflow-hidden rounded-lg bg-black">
              {cur?.run?.videoUrl ? (
                <video
                  key={cur.id}
                  ref={video}
                  src={cur.run.videoUrl}
                  autoPlay={playing}
                  playsInline
                  onPlay={() => setPlaying(true)}
                  onPause={(e) => { if (!e.currentTarget.ended) setPlaying(false); }}
                  onEnded={advance}
                  onLoadedMetadata={(e) => { e.currentTarget.currentTime = seekTo.current ?? a0; seekTo.current = null; }}
                  onTimeUpdate={(e) => { setPos(e.currentTarget.currentTime); if (!e.currentTarget.paused && e.currentTarget.currentTime >= a1 - 0.03) advance(); }}
                  className="aspect-[9/16] w-full object-cover"
                />
              ) : <div className="grid aspect-[9/16] w-full place-items-center text-[12px] text-white/60">Chọn ít nhất một clip</div>}
              {cur && <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between text-[11px] text-white/85"><span className="font-mono">{cur.id}</span><span>{curIdx + 1}/{seq.length}</span></div>}
              {/* Tải trước clip kế để chuyển clip không bị khựng */}
              {next?.run?.videoUrl && <video key={`pre-${next.id}`} src={next.run.videoUrl} preload="auto" muted className="hidden" />}
            </div>
            {total > 0 && (
              <div className="mt-3 flex items-center gap-2 text-[11px] tabular-nums text-muted">
                <span className="w-9 text-right">{fmt(overall)}</span>
                <input type="range" min={0} max={total} step={0.05} value={Math.min(overall, total)} onChange={(e) => scrub(Number(e.target.value))} aria-label="Tua cả bản ghép" className="h-1.5 flex-1 cursor-pointer accent-[var(--accent)]" />
                <span className="w-9">{fmt(total)}</span>
              </div>
            )}
            {/* Thanh tổng: mỗi clip một đoạn, chiều rộng theo thời lượng, bấm để nhảy tới clip */}
            {seq.length > 0 && (
              <div className="mt-2 flex gap-0.5">
                {seq.map((c, i) => (
                  <button key={c.id} onClick={() => goto(i, null, playing)} style={{ flex: Math.max(lens[i], 0.5) }} title={c.id}
                    className={`h-2 rounded-full transition ${i === curIdx ? "bg-accent" : i < curIdx ? "bg-accent/40" : "bg-surface-3 hover:bg-line-strong"}`} />
                ))}
              </div>
            )}
            <div className="mt-3 flex items-center justify-center gap-2">
              <Btn variant="ghost" size="sm" icon={SkipBack} disabled={curIdx <= 0} onClick={() => goto(Math.max(0, curIdx - 1), null, playing)} aria-label="Clip trước" />
              <Btn variant="secondary" size="sm" icon={playing ? Pause : Play} disabled={!cur} onClick={toggleP}>{playing ? "Tạm dừng" : "Phát cả bản ghép"}</Btn>
              <Btn variant="ghost" size="sm" icon={SkipForward} disabled={curIdx < 0 || curIdx >= seq.length - 1} onClick={() => goto(curIdx + 1, null, playing)} aria-label="Clip sau" />
            </div>
          </div>
          {missing > 0 && <p className="rounded-xl border border-line bg-surface-2/60 p-3 text-[12.5px] text-muted">{missing} clip chưa có video nên chưa vào bản ghép.</p>}
        </div>

        {/* Chuỗi clip và mối nối */}
        <div className="space-y-4">
          <Card title="Chọn clip vào bản ghép" desc="Bỏ tick clip không muốn xem, hoặc chọn một đoạn liên tiếp để xem riêng. Clip đã cắt thì phát đúng đoạn cắt."
            right={<div className="flex gap-1.5"><Btn size="sm" onClick={() => setOnly(all.map((c) => c.id), all.map((c) => c.id))}>Chọn hết</Btn></div>}>
            <div className="flex flex-wrap gap-2 px-5 pb-4">
              {all.map((c) => {
                const on = !off.has(c.id);
                return (
                  <button key={c.id} onClick={() => toggle(c.id)} aria-pressed={on}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[12.5px] transition ${on ? "border-accent/50 bg-accent/10 text-fg" : "border-line bg-surface-2 text-subtle line-through"}`}>
                    <span className={`grid h-4 w-4 place-items-center rounded border ${on ? "border-accent bg-accent text-accent-ink" : "border-line-strong"}`}>{on && <Check size={11} strokeWidth={3} />}</span>
                    {c.id}
                  </button>
                );
              })}
            </div>
          </Card>

          <Card title="Mối nối giữa các clip" desc="Mỗi mối nối: khung cuối clip trước và khung đầu clip sau. Bấm Xem chỗ nối để phát từ vài giây cuối clip trước, rồi đánh dấu ổn hoặc lệch.">
            {pairs.length === 0 ? (
              <p className="px-5 pb-5 text-[13px] text-muted">Cần ít nhất hai clip trong bản ghép để có mối nối.</p>
            ) : (
              <ul className="divide-y divide-line">
                {pairs.map((p) => {
                  const m = joins[p.id];
                  const [, ae] = range(p.a.id, p.a.dur);
                  const [bs] = range(p.b.id, p.b.dur);
                  return (
                    <li key={p.id} className={`px-5 py-4 ${m === "bad" ? "bg-err/5" : ""}`}>
                      <div className="flex flex-wrap items-center gap-4">
                        <div className="text-center">
                          <div className="h-[132px] w-[74px] overflow-hidden rounded-lg bg-black ring-1 ring-line">
                            {p.a.run?.lastFrameUrl
                              // eslint-disable-next-line @next/next/no-img-element
                              ? <img src={p.a.run.lastFrameUrl} alt={`Khung cuối ${p.a.id}`} className="h-full w-full object-cover" />
                              : <video src={withT(p.a.run!.videoUrl!, ae - 0.1)} muted preload="metadata" className="h-full w-full object-cover" />}
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-muted">{p.a.id} · cuối</div>
                        </div>
                        <ArrowDown size={18} className="-rotate-90 text-subtle" />
                        <div className="text-center">
                          <div className="h-[132px] w-[74px] overflow-hidden rounded-lg bg-black ring-1 ring-line">
                            <video src={withT(p.b.run!.videoUrl!, bs + 0.1)} muted preload="metadata" className="h-full w-full object-cover" />
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-muted">{p.b.id} · đầu</div>
                        </div>
                        <div className="min-w-[200px] flex-1 space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            <Btn size="sm" icon={Play} onClick={() => playJoin(p.i)}>Xem chỗ nối</Btn>
                            <Btn size="sm" variant={m === "ok" ? "primary" : "secondary"} icon={Check} onClick={() => mark(p.id, m === "ok" ? null : "ok")}>Ổn</Btn>
                            <Btn size="sm" variant={m === "bad" ? "danger" : "secondary"} icon={TriangleAlert} onClick={() => mark(p.id, m === "bad" ? null : "bad")}>Lệch</Btn>
                          </div>
                          {m === "bad" && (
                            <div className="flex flex-wrap items-center gap-2 text-[12px] text-err">
                              Nối {p.a.id} sang {p.b.id} bị lệch.
                              <Link href={`/clip/edit?clip=${p.b.id}`} onClick={onLeave}><Btn size="sm" icon={RefreshCw}>Sửa và tạo lại {p.b.id}</Btn></Link>
                            </div>
                          )}
                          {!m && <p className="text-[12px] text-subtle">Chưa đánh dấu.</p>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );

  if (embedded) return body;
  return (
    <Page wide>
      <PageHeader icon={Waypoints} help="nav.continuity"
        eyebrow="Toàn tập"
        title="Ghép thử"
        desc="Lắp các clip lại với nhau để xem chỗ nối trước khi quyết định tạo lại. Chỉ phát thử ngay trong trình duyệt, không gọi máy chủ và không tốn tiền."
        tag={tag}
      />
      {body}
    </Page>
  );
}
