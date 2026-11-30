"use client";

import Link from "next/link";
import {
  ArrowRight, CheckCircle2, Clapperboard, Film, Images, Lock, ScanFace, ShieldAlert, Sparkles, Wallet, LayoutDashboard,
} from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Poster, Ring, Stat } from "@/components/ui";
import VideoFrame from "@/components/VideoFrame";
import { videoOf } from "@/lib/shots";
import EditProjectButton from "@/components/EditProjectButton";
import { useEpisode } from "@/lib/episode";
import { useImportedScript } from "@/lib/scriptImport";
import { costOf, usd } from "@/lib/ark";
import { ago } from "@/lib/portfolio";
import { useWorkspace } from "@/lib/workspace";

const clipTone = { "Thành công": "ok", "Bị chặn": "err", "Nháp": "idle", "Sẵn sàng": "info", "Đang chạy": "info", "Lỗi": "err" } as const;

type Todo = { icon: typeof Images; text: string; sub: string; href: string; tone: "warn" | "err" | "info" };

export default function Dashboard() {
  const ws = useWorkspace();
  const { stored } = useImportedScript();
  const { clips, assets, gates, questionsLeft, imagesApproved: approved } = useEpisode();
  const done = clips.filter((c) => c.status === "Thành công").length;
  const blocked = clips.filter((c) => c.status === "Bị chặn").length;
  const pendingFrames = 0; // khung cuối chờ xác nhận: có khi clip đã chạy và có video
  const doneGates = gates.filter((g) => g.status === "done").length;
  const progress = Math.round((doneGates / Math.max(1, gates.length)) * 100);
  const active = gates.find((g) => g.status === "active");
  const totalDur = clips.reduce((s, c) => s + c.dur, 0);
  const nextClip = clips.find((c) => c.status === "Nháp");
  const errors = stored?.data.check.errors ?? 0;

  // Việc cần làm: suy ra từ kịch bản đã nhập
  const todos: Todo[] = [];
  if (errors > 0) todos.push({ icon: ShieldAlert, text: `Kịch bản còn ${errors} lỗi E`, sub: "Sửa kịch bản rồi nhập lại", href: "/prepare/script", tone: "err" });
  if (questionsLeft > 0) todos.push({ icon: Sparkles, text: `Trả lời ${questionsLeft} mục CẦN XÁC NHẬN`, sub: "Chưa trả lời hết thì dừng, không tự bịa", href: "/prepare/script", tone: "info" });
  if (assets.length - approved > 0) todos.push({ icon: Images, text: `Duyệt ${assets.length - approved} ảnh còn lại`, sub: "Tối đa 10 ảnh mỗi lượt", href: "/prepare/assets", tone: "warn" });
  const activity = stored ? [{ who: "Bạn", what: `nhập kịch bản T${stored.data.tap} từ ${stored.label}`, t: ago(stored.at) }] : [];

  return (
    <Page>
      <PageHeader icon={LayoutDashboard} help="nav.overview" eyebrow="Bảng điều khiển" title={`${ws.project.name} · Tập ${ws.episode}`} desc="Tổng quan sản xuất của tập hiện tại." actions={<><EditProjectButton /><Btn icon={Film}>Xem phim đã ghép</Btn></>} />

      {/* Hero */}
      <section className="surface relative overflow-hidden rounded-2xl p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-accent-2/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-8">
          <Ring value={progress} size={116} stroke={9} sub="hoàn thành" />
          <div className="min-w-[260px] flex-1">
            <div className="flex items-center gap-2">
              <Badge tone="info">Bước hiện tại</Badge>
              <span className="text-xs text-subtle">{doneGates}/{gates.length} cổng đã qua</span>
            </div>
            <h2 className="mt-2.5 text-2xl font-semibold tracking-tight">{active?.label ?? "Hoàn tất các cổng"}</h2>
            <p className="mt-1 text-sm text-muted">{active?.at ? `${active.at}. ` : ""}Ảnh chưa duyệt hết thì chưa được viết hay chạy prompt video.</p>
            <div className="mt-4 flex gap-2">
              <Link href={active?.href ?? "/episode"}><Btn variant="primary" icon={ArrowRight}>Tiếp tục</Btn></Link>
              <Link href="/episode"><Btn>Xem các cổng duyệt</Btn></Link>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-6 text-center">
            {[["Clip", `${clips.length}`], ["Thời lượng", `~${totalDur}s`], ["Tỉ lệ", ws.project.ratio]].map(([k, v]) => (
              <div key={k}>
                <div className="text-2xl font-semibold tabular-nums">{v}</div>
                <div className="mt-0.5 text-[11px] uppercase tracking-wider text-subtle">{k}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Mini pipeline */}
        <div className="relative mt-7 flex items-center gap-1.5">
          {gates.map((g, gi) => (
            <div key={g.key} className="group flex-1" title={g.label}>
              <div style={{ "--d": `${300 + gi * 90}ms` } as React.CSSProperties} className={`grow-x h-1.5 rounded-full ${g.status === "done" ? "bg-ok" : g.status === "active" ? "bg-[linear-gradient(90deg,var(--accent),var(--accent-2))]" : "bg-surface-3"}`} />
              <div className={`mt-2 hidden truncate text-[11px] xl:block ${g.status === "active" ? "font-medium text-fg" : "text-subtle"}`}>{g.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Stats */}
      <div className="mt-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={Images} label="Ảnh đã duyệt" value={`${approved}/${assets.length}`} hint={assets.length ? `${assets.length - approved} ảnh chờ xử lý` : "Không có tài sản mới"} tone="info" />
        <Stat icon={Clapperboard} label="Clip thành công" value={`${done}/${clips.length}`} hint="Chưa có clip nào chạy" tone="ok" />
        <Stat icon={ShieldAlert} label="Clip bị chặn" value={String(blocked)} hint="Cần áp bản nhẹ" tone={blocked ? "err" : "idle"} />
        <Stat icon={ScanFace} label="Khung cuối chờ xác nhận" value={String(pendingFrames)} hint="Chặn clip phụ thuộc" tone={pendingFrames ? "warn" : "idle"} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          <Card title="Clip của tập" desc="Thứ tự trong phim" right={<Link href="/clip/edit" className="text-[13px] text-accent hover:underline">Mở trình soạn</Link>}>
            <div className="flex gap-3 overflow-x-auto px-5 pb-5">
              {clips.map((c, ci) => (
                <Link key={c.id} href={`/clip/edit?clip=${c.id}`} className="reveal group w-[118px] shrink-0" style={{ "--i": ci + 3 } as React.CSSProperties}>
                  <div className="relative">
                    {videoOf(c.id) ? <VideoFrame clip={c.id} t={1.2} caption={c.id} className="transition group-hover:ring-2 group-hover:ring-accent/60" /> : <Poster name={c.id} kind="frame" caption={c.id} className="transition group-hover:ring-accent/60" />}
                    <div className="absolute right-1.5 top-1.5">
                      {c.status === "Thành công" ? <CheckCircle2 size={16} className="text-ok drop-shadow" /> : c.dependsOn && clips.find((x) => x.id === c.dependsOn)?.status !== "Thành công" ? <Lock size={14} className="text-white/70" /> : null}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs tabular-nums text-muted">{c.dur}s · {c.shots} shot</span>
                  </div>
                  <div className="mt-1"><Badge tone={clipTone[c.status]}>{c.status}</Badge></div>
                </Link>
              ))}
            </div>
          </Card>

          <Card title="Hoạt động gần đây">
            {activity.length === 0 && <p className="px-5 pb-4 text-[13px] text-muted">Chưa có hoạt động nào.</p>}
            <ul className="px-5 pb-4">
              {activity.map((a, i) => (
                <li key={i} className="reveal relative flex gap-3 py-2.5" style={{ "--i": i + 5 } as React.CSSProperties}>
                  {i < activity.length - 1 && <span className="absolute left-[5px] top-6 h-full w-px bg-line" />}
                  <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-accent bg-surface" />
                  <div className="flex-1 text-[13.5px]"><span className="font-medium">{a.who}</span> <span className="text-muted">{a.what}</span></div>
                  <span className="text-xs text-subtle">{a.t}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Việc cần làm" help="card.todos" right={<Badge tone={todos.length ? "warn" : "ok"}>{todos.length}</Badge>}>
            {todos.length === 0 && <p className="px-5 pb-4 text-[13px] text-muted">Không có việc nào đang chờ.</p>}
            <ul className="px-2 pb-2">
              {todos.map((t, ti) => {
                const tone = { warn: "text-warn bg-warn/10", err: "text-err bg-err/10", info: "text-accent bg-accent/10" }[t.tone];
                return (
                  <li key={t.text} className="reveal" style={{ "--i": ti + 4 } as React.CSSProperties}>
                    <Link href={t.href} className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition hover:bg-surface-2">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}><t.icon size={17} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium">{t.text}</span>
                        <span className="block truncate text-xs text-subtle">{t.sub}</span>
                      </span>
                      <ArrowRight size={15} className="text-subtle opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Chi phí" help="card.cost" right={<Wallet size={15} className="text-subtle" />} pad>
            <div className="flex items-end justify-between">
              <div className="text-3xl font-semibold tabular-nums tracking-tight">{usd(0)}</div>
              <div className="pb-1 text-xs text-subtle">tổng đã tiêu</div>
            </div>
            {nextClip && (
              <div className="mt-4 space-y-2 text-[13px]">
                <div className="flex justify-between"><span className="text-muted">Ước tính {nextClip.id} (2.5, 720p)</span><span className="tabular-nums">~{usd(costOf("2.5", "720p", ws.project.ratio, nextClip.dur))}</span></div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </Page>
  );
}
