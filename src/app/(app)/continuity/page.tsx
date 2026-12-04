"use client";

import Link from "next/link";
import { AlertOctagon, AlertTriangle, ArrowRight, CheckCircle2, Layers, Link2, Lock, Waypoints } from "lucide-react";
import { Badge, Btn, Page, PageHeader, Poster, Stat } from "@/components/ui";
import FrameThumb from "@/components/FrameThumb";
import { buildLinks, type Link as ChainLink } from "@/lib/continuity";
import { useEpisode } from "@/lib/episode";
import { SIZE_CLASS_LABEL, previewFrame, shots as allShots } from "@/lib/shots";
import { useProject } from "@/lib/store";

const statusTone = { "Thành công": "ok", "Bị chặn": "err", "Nháp": "idle", "Sẵn sàng": "info", "Đang chạy": "info", "Lỗi": "err" } as const;

function level(l?: ChainLink): "err" | "warn" | "ok" | "none" {
  if (!l) return "none";
  if (l.issues.some((i) => i.level === "error")) return "err";
  if (l.issues.length) return "warn";
  return "ok";
}
const dot = { err: "bg-err", warn: "bg-warn", ok: "bg-ok", none: "bg-line-strong" } as const;
const ring = { err: "border-err/40", warn: "border-warn/40", ok: "border-line", none: "border-line" } as const;

export default function Continuity() {
  const { clips } = useEpisode();
  const { frames, packs } = useProject();
  const links = buildLinks(frames);
  const byTo = new Map(links.map((l) => [l.to.id, l]));
  const errors = links.filter((l) => level(l) === "err");
  const warns = links.filter((l) => level(l) === "warn");
  const oks = links.filter((l) => level(l) === "ok");
  const cross = links.filter((l) => l.cross);

  return (
    <Page wide>
      <PageHeader icon={Waypoints} help="nav.continuity"
        eyebrow="Toàn tập"
        title="Chuỗi nối"
        desc="Bản đồ nối giữa các shot và các clip: khung cuối nào dẫn sang shot nào, mối nối nào đang lỗi hoặc đang bị chặn."
        actions={<Link href="/clip/frames"><Btn icon={Layers}>Mở kho khung hình</Btn></Link>}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={Link2} label="Mối nối" value={String(links.length)} hint={`${cross.length} nối clip · ${links.length - cross.length} trong clip`} tone="info" />
        <Stat icon={CheckCircle2} label="Ổn" value={String(oks.length)} hint="Khác trạm hoặc khác lớp cỡ cảnh" tone="ok" />
        <Stat icon={AlertTriangle} label="Cảnh báo" value={String(warns.length)} hint="Đảo trục, tay chưa rõ" tone={warns.length ? "warn" : "idle"} />
        <Stat icon={AlertOctagon} label="Lỗi chặn" value={String(errors.length)} hint="Phải sửa trước khi gửi" tone={errors.length ? "err" : "idle"} />
      </div>

      {errors.length > 0 && (
        <section className="surface reveal mt-5 overflow-hidden rounded-xl !border-err/30">
          <div className="flex items-center gap-2 border-b border-line bg-err/5 px-5 py-3 text-[13.5px] font-semibold text-err">
            <Lock size={15} /> Đang chặn gửi ({errors.length})
          </div>
          <ul className="divide-y divide-line">
            {errors.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="rounded-md bg-surface-2 px-2 py-1 font-mono text-[12px] ring-1 ring-inset ring-line">
                  {l.from.id} <ArrowRight size={11} className="mx-0.5 inline" /> {l.to.id}
                </span>
                <div className="min-w-[260px] flex-1 text-[13px]">
                  {l.issues.filter((i) => i.level === "error").map((i) => (
                    <div key={i.code}><span className="mr-2 font-mono text-[11px] text-err">{i.code}</span>{i.msg}</div>
                  ))}
                </div>
                <Link href={l.issues.some((i) => i.code === "NOI04") ? `/clip/confirm?clip=${l.from.clip}` : `/clip/edit?clip=${l.to.clip}&view=shots`}>
                  <Btn size="sm">{l.issues.some((i) => i.code === "NOI04") ? "Xác nhận khung cuối" : "Sửa shot"}</Btn>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Bản đồ */}
      <div className="mt-6 overflow-x-auto pb-4">
        <div className="flex min-w-max items-stretch">
          {clips.map((clip, ci) => {
            const list = allShots.filter((s) => s.clip === clip.id);
            const incomingCross = ci > 0 && list[0] ? byTo.get(list[0].id) : undefined;
            const packN = (packs[clip.id] ?? []).length;
            return (
              <div key={clip.id} className="flex items-stretch">
                {ci > 0 && (
                  <div className="flex w-[132px] flex-col items-center justify-center px-2">
                    {(() => {
                      const lv = level(incomingCross);
                      const cls = { err: "border-err/35 bg-err/5 text-err", warn: "border-warn/35 bg-warn/5 text-warn", ok: "border-ok/30 bg-ok/5 text-ok", none: "border-line bg-surface-2 text-subtle" }[lv];
                      const Icon = lv === "err" ? AlertOctagon : lv === "warn" ? AlertTriangle : CheckCircle2;
                      return (
                        <>
                          <div className={`reveal flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${cls}`} style={{ "--i": ci } as React.CSSProperties}>
                            <Icon size={12} /> {lv === "err" ? "Bị chặn" : lv === "warn" ? "Cảnh báo" : "Ổn"}
                          </div>
                          <div className="my-2 flex w-full items-center">
                            <span className={`grow-x h-0.5 flex-1 rounded-full ${lv === "err" ? "bg-err/50" : lv === "warn" ? "bg-warn/50" : "bg-line-strong"}`} style={{ "--d": `${ci * 120}ms` } as React.CSSProperties} />
                            <ArrowRight size={14} className="-ml-1 text-subtle" />
                          </div>
                          <div className="text-center text-[10.5px] leading-tight text-subtle">
                            {incomingCross ? `${incomingCross.from.id.slice(-2)} → S1` : "—"}
                            <br />{packN} khung reference
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                <section className="surface reveal w-[272px] shrink-0 rounded-xl" style={{ "--i": ci } as React.CSSProperties}>
                  <header className="flex items-center justify-between border-b border-line px-4 py-3">
                    <div>
                      <div className="font-mono text-[15px] font-semibold">{clip.id}</div>
                      <div className="text-[11.5px] text-subtle">{clip.scene} · {clip.dur}s · {list.length} shot</div>
                    </div>
                    <Badge tone={statusTone[clip.status]}>{clip.status}</Badge>
                  </header>
                  {list.length === 0 && <p className="px-4 py-5 text-[12.5px] text-muted">Chưa có shot. Shot có khi prompt của clip được soạn.</p>}
                  <ol className="p-3">
                    {list.map((sh, i) => {
                      const end = previewFrame(frames, sh.id);
                      const into = i === 0 ? incomingCross : byTo.get(sh.id);
                      const lv = level(into);
                      return (
                        <li key={sh.id}>
                          {i > 0 && (
                            <div className="ml-[22px] flex h-3 items-center">
                              <span className={`h-full w-px ${lv === "err" ? "bg-err/50" : "bg-line-strong"}`} />
                            </div>
                          )}
                          <div className={`flex items-center gap-3 rounded-lg border bg-surface-2/50 p-2 transition hover:bg-surface-2 ${ring[lv]}`}>
                            <span className={`h-2 w-2 shrink-0 rounded-full ${dot[lv]}`} title={lv === "none" ? "Điểm bắt đầu" : lv} />
                            <div className="w-9 shrink-0">{end ? <FrameThumb frame={end} showMeta={false} /> : <Poster name={sh.id} kind="frame" className="w-full opacity-40" />}</div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[12.5px] font-bold text-accent">S{sh.n}</span>
                                <span className="truncate text-[12px] font-medium">{sh.size}</span>
                                {end?.approved && <CheckCircle2 size={12} className="shrink-0 text-ok" />}
                              </div>
                              <div className="truncate font-mono text-[10.5px] text-subtle">{sh.station}</div>
                              <div className="text-[10.5px] text-subtle">lớp {SIZE_CLASS_LABEL[sh.sizeClass]}</div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 text-[12px] text-subtle">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-ok" /> Mối nối ổn</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" /> Cảnh báo (đảo trục, tay chưa rõ)</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-err" /> Lỗi chặn (trùng trạm và cỡ cảnh, khung cuối chưa xác nhận)</span>
        <span className="flex items-center gap-1.5"><CheckCircle2 size={12} className="text-ok" /> Khung cuối đã xác nhận</span>
      </div>
    </Page>
  );
}
