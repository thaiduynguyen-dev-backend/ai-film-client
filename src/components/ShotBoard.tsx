"use client";

import Link from "next/link";
import { AlertOctagon, AlertTriangle, ArrowRight, CheckCircle2, FileCode2, Link2, MessageSquareQuote, Scissors } from "lucide-react";
import { Badge, Poster } from "./ui";
import VideoFrame from "./VideoFrame";
import FrameThumb, { EmptyFrame } from "./FrameThumb";
import { buildLinks, fmtT, type Link as ChainLink } from "@/lib/continuity";
import { SCREEN_LABEL, SIZE_CLASS_LABEL, coverFrame, videoOf, type Shot } from "@/lib/shots";
import { useProject } from "@/lib/store";
import { useEpisode } from "@/lib/episode";
import { clipRunOf, useRuns } from "@/lib/runs";

function LinkPill({ link, label }: { link: ChainLink; label?: string }) {
  const err = link.issues.filter((i) => i.level === "error");
  const warn = link.issues.filter((i) => i.level === "warn");
  const tone = err.length ? "err" : warn.length ? "warn" : "ok";
  const cls = { err: "border-err/30 bg-err/5 text-err", warn: "border-warn/30 bg-warn/5 text-warn", ok: "border-ok/25 bg-ok/5 text-ok" }[tone];
  const Icon = err.length ? AlertOctagon : warn.length ? AlertTriangle : CheckCircle2;
  return (
    <div className="relative flex items-stretch gap-3 py-1.5 pl-[52px]">
      <span className={`absolute left-[26px] top-0 bottom-0 w-px ${err.length ? "bg-err/40" : "bg-line-strong"}`} />
      <div className={`flex-1 rounded-lg border px-3 py-2 text-[12.5px] ${cls}`}>
        <div className="flex items-center gap-2 font-medium">
          <Icon size={14} />
          <span>
            {label ?? `${link.from.id.slice(-2)} → ${link.to.id.slice(-2)}`}
            {link.cross && <span className="ml-1.5 rounded bg-surface px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-muted">nối clip</span>}
          </span>
          {tone === "ok" && <span className="font-normal text-muted">khác trạm hoặc khác lớp cỡ cảnh, bên màn hình giữ nguyên</span>}
        </div>
        {link.issues.map((i) => (
          <div key={i.code} className="mt-1 flex gap-2 text-muted">
            <span className={`font-mono text-[10.5px] ${i.level === "error" ? "text-err" : "text-warn"}`}>{i.code}</span>
            <span>{i.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ShotBoard({ clipId }: { clipId: string }) {
  const { frames, packs } = useProject();
  const { clips, shots: epShots } = useEpisode();
  const clip = clips.find((c) => c.id === clipId);
  const list = epShots.filter((s) => s.clip === clipId);
  const runs = useRuns();
  // Khung cuối của cả clip do BytePlus trả về (return_last_frame): đó mới là khung dùng làm reference cho clip sau
  const lastOf = (id: string) => clipRunOf(runs.runs[id], runs.now);
  const links = buildLinks(frames).map((l) => {
    if (!l.cross) return l;
    const r = lastOf(l.from.clip);
    if (!r?.lastFrameUrl && !r?.lastTaskId) return l;
    const issues = l.issues.filter((i) => i.code !== "NOI04" && i.code !== "NOI05");
    if (!r.fullConfirmed) issues.push({ level: "error", code: "NOI04", msg: "Khung cuối do BytePlus trả về chưa được xác nhận nên chưa được dùng làm reference cho clip sau. Xác nhận ở Canvas." });
    return { ...l, issues };
  });
  const hasVideo = !!clip && !!videoOf(clip.id);
  const incoming = links.find((l) => l.cross && l.to.id === list[0]?.id);
  const outgoing = links.find((l) => l.cross && l.from.id === list[list.length - 1]?.id);

  const usedBy = (sh: Shot) =>
    Object.entries(packs)
      .filter(([, ids]) => ids.some((id) => frames.find((f) => f.id === id)?.shot === sh.id))
      .map(([target]) => target);

  return (
    <div>
      {incoming && (
        <div className="-ml-[52px] mb-1">
          <LinkPill link={incoming} label={`Vào từ ${incoming.from.clip} · ${incoming.from.id.slice(-2)} → S1`} />
        </div>
      )}

      {list.map((sh, i) => {
        const end = coverFrame(frames, sh.id);
        const link = links.find((l) => !l.cross && l.from.id === sh.id);
        const targets = usedBy(sh);
        return (
          <div key={sh.id}>
            <article className="surface lift reveal relative rounded-xl p-4" style={{ "--i": i } as React.CSSProperties}>
              <div className="flex flex-wrap gap-5">
                {/* Số shot + mốc thời gian */}
                <div className="w-[64px] shrink-0">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/12 text-[15px] font-bold text-accent">S{sh.n}</div>
                  <div className="mt-2 font-mono text-[11px] leading-snug text-muted">{fmtT(sh.start)}<br />{fmtT(sh.end)}</div>
                  <div className="mt-1 text-[10.5px] text-subtle">{(sh.end - sh.start).toFixed(1).replace(".", ",")}s</div>
                </div>

                {/* Khung đầu → khung cuối */}
                <div className="flex shrink-0 items-center gap-2">
                  <div className="w-[72px]">
                    {hasVideo ? (videoOf(sh.clip) ? <VideoFrame clip={sh.clip} t={sh.start + 0.04} caption="Đầu shot" className="w-full" /> : <Poster name={`${sh.id}-s`} kind="frame" caption="Đầu shot" className="w-full" />) : <EmptyFrame label="Chưa có video" />}
                  </div>
                  <ArrowRight size={14} className="text-subtle" />
                  <div className="w-[72px]">
                    {i === list.length - 1 && lastOf(sh.clip)?.lastFrameUrl ? (
                      <div className="relative overflow-hidden rounded-lg border border-line bg-black">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={lastOf(sh.clip)!.lastFrameUrl} alt={`Khung cuối ${sh.clip}`} className="aspect-[9/16] w-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 bg-black/65 px-1 py-0.5 text-center text-[10px] text-white">Cuối clip · BytePlus</span>
                      </div>
                    ) : end ? <FrameThumb frame={end} /> : hasVideo && videoOf(sh.clip) ? <VideoFrame clip={sh.clip} t={Math.max(0, sh.end - 0.04)} caption="Cuối shot · cắt từ video" className="w-full" /> : <EmptyFrame label={i === list.length - 1 ? "Chưa có khung cuối" : "Chưa có video"} />}
                  </div>
                </div>

                {/* Thông tin shot */}
                <div className="min-w-[260px] flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="info" dot={false}>{sh.size}</Badge>
                    <Badge dot={false}>{sh.angle}</Badge>
                    <Badge dot={false}>{sh.move}</Badge>
                    <span className="rounded-md bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-muted ring-1 ring-inset ring-line">{sh.station}</span>
                    <span className="text-[11px] text-subtle">lớp {SIZE_CLASS_LABEL[sh.sizeClass]}</span>
                  </div>
                  <p className="mt-2 text-[13.5px]">{sh.action}</p>
                  {sh.dialog && (
                    <div className="mt-2 inline-flex items-start gap-2 rounded-lg bg-surface-2 px-3 py-1.5 text-[12.5px] ring-1 ring-inset ring-line">
                      <MessageSquareQuote size={13} className="mt-0.5 shrink-0 text-accent" />
                      <span><span className="text-muted">{sh.dialog.who}:</span> “{sh.dialog.text}”</span>
                    </div>
                  )}
                  {sh.chars.length > 0 ? (
                    <div className="mt-3">
                      <div className="mb-1 text-[10.5px] font-medium uppercase tracking-wider text-subtle">Trạng thái cuối shot</div>
                      <div className="flex flex-wrap gap-2">
                        {sh.chars.map((ch) => (
                          <div key={ch.who} className="rounded-lg border border-line bg-surface-2/60 px-2.5 py-1.5 text-[11.5px]">
                            <span className="font-semibold">{ch.who}</span>
                            <span className="ml-1.5 rounded bg-surface px-1 py-0.5 text-[10px] text-muted">{SCREEN_LABEL[ch.screen]}</span>
                            <div className="mt-0.5 text-muted">{ch.pose} · T: <span className={ch.lh === "?" ? "text-warn" : ""}>{ch.lh}</span> · P: <span className={ch.rh === "?" ? "text-warn" : ""}>{ch.rh}</span></div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 text-[11.5px] text-subtle">Shot chi tiết đạo cụ, không có nhân vật trong khung.</div>
                  )}
                </div>

                {/* Dùng làm reference */}
                <div className="flex w-[150px] shrink-0 flex-col items-start gap-2">
                  <div className="text-[10.5px] font-medium uppercase tracking-wider text-subtle">Reference cho</div>
                  <div className="flex flex-wrap gap-1.5">
                    {targets.length ? targets.map((t) => <Badge key={t} tone="info" dot={false}><Link2 size={10} className="mr-0.5 inline" />{t}</Badge>) : <span className="text-[12px] text-subtle">Chưa dùng</span>}
                  </div>
                  <div className="mt-auto flex flex-col items-start gap-1.5">
                    <Link href={`/clip/versions?clip=${sh.clip}&shot=${sh.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 px-2.5 py-1.5 text-[12px] font-medium transition hover:bg-surface-3">
                      <FileCode2 size={13} /> Prompt shot
                    </Link>
                    {hasVideo && (
                      <Link href={`/clip/frames?clip=${clips[Math.min(clips.length - 1, clips.findIndex((c) => c.id === sh.clip) + 1)].id}&shot=${sh.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 px-2.5 py-1.5 text-[12px] font-medium transition hover:bg-surface-3">
                        <Scissors size={13} /> Quản lý khung
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </article>
            {link && <LinkPill link={link} />}
          </div>
        );
      })}

      {outgoing && (
        <div className="-ml-[52px] mt-1">
          <LinkPill link={outgoing} label={`Ra ${outgoing.to.clip} · ${outgoing.from.id.slice(-2)} → S1`} />
        </div>
      )}
    </div>
  );
}
