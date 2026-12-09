"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, Clapperboard, FolderPlus, Layers, ListTodo, Pencil, Search, Wallet, LayoutGrid } from "lucide-react";
import { Badge, Bar, Btn, Card, Page, PageHeader, Poster, Segmented, Stat } from "@/components/ui";
import NewProjectDialog from "@/components/NewProjectDialog";
import EditProjectDialog from "@/components/EditProjectDialog";
import ProjectLogo from "@/components/ProjectLogo";
import { ago, buildInbox, projectSummary } from "@/lib/portfolio";
import { useAllImports } from "@/lib/scriptImport";
import { useWorkspace, type Project } from "@/lib/workspace";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();
const money = (n: number) => `$${n.toFixed(2).replace(".", ",")}`;


export default function Portfolio() {
  const router = useRouter();
  const { projects, project: current, episode: currentEp, select } = useWorkspace();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "active" | "todo">("all");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const imports = useAllImports();
  const rows = projects.map((p) => ({ p, s: projectSummary(p, imports) }));
  const inbox = buildInbox(projects, imports);
  // Hoạt động thật duy nhất hiện có: các lần nhập kịch bản
  const activity = Object.entries(imports)
    .map(([k, v]) => {
      const [pid, ep] = k.split(":");
      return { at: v.at, who: "Bạn", what: `nhập kịch bản ${ep} từ ${v.label}`, where: `${projects.find((x) => x.id === pid)?.name ?? pid} · ${ep}`, t: ago(v.at) };
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);
  const shown = rows.filter(({ p, s }) => (filter === "all" || (filter === "active" ? s.started > 0 : s.started === 0)) && (!q || norm(p.name).includes(norm(q))));

  const totals = {
    started: rows.reduce((a, r) => a + r.s.active, 0),
    todos: rows.reduce((a, r) => a + r.s.todos, 0),
    cost: rows.reduce((a, r) => a + r.s.cost, 0),
  };

  // Bấm vào một phim: chọn phim (và tập) rồi vào trang Tổng quan của phim đó
  const open = (p: Project, ep?: string, to = "/") => {
    select(p.id, ep);
    router.push(to);
  };

  return (
    <Page wide>
      <PageHeader icon={LayoutGrid} help="nav.projects" variant="hero"
        eyebrow="Tất cả phim"
        title="Tất cả dự án"
        desc="Nhìn toàn bộ các phim đang làm. Bấm vào một phim để vào trang Tổng quan của phim đó."
        actions={<Btn variant="primary" icon={FolderPlus} onClick={() => setCreating(true)}>Tạo dự án mới</Btn>}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={Layers} label="Dự án" value={String(projects.length)} hint={`${rows.reduce((a, r) => a + r.p.episodes.length, 0)} tập tất cả`} tone="info" />
        <Stat icon={Clapperboard} label="Tập đang làm" value={String(totals.started)} hint="Đã có kịch bản và dữ liệu" tone="ok" />
        <Stat icon={ListTodo} label="Việc cần xử lý" value={String(totals.todos)} hint="Gộp từ mọi dự án" tone={totals.todos ? "warn" : "idle"} />
        <Stat icon={Wallet} label="Chi phí API" value={money(totals.cost)} hint="Tổng đã tiêu của mọi dự án" tone="idle" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-[320px]">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm dự án…"
                className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-[13.5px] outline-none placeholder:text-subtle focus:border-accent"
              />
            </div>
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "Tất cả", count: projects.length },
                { value: "active", label: "Đang làm", count: rows.filter((r) => r.s.started > 0).length },
                { value: "todo", label: "Chưa bắt đầu", count: rows.filter((r) => r.s.started === 0).length },
              ]}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {shown.map(({ p, s }, i) => {
              const isCurrent = p.id === current.id;
              const act = s.eps.find((e) => e.state === "active") ?? s.eps.find((e) => e.state === "done");
              return (
                <article
                  key={p.id}
                  style={{ "--i": i } as React.CSSProperties}
                  className={`surface lift reveal group relative overflow-hidden rounded-2xl p-5 ${isCurrent ? "!border-accent/40" : ""}`}
                >
                  {/* Cả thẻ là một liên kết lớn: bấm vào đâu cũng mở phim này */}
                  <button onClick={() => open(p, act?.ep)} className="absolute inset-0 z-0 cursor-pointer" aria-label={`Mở dự án ${p.name}`} />

                  <div className="relative z-10 flex gap-4 pointer-events-none">
                    <div className="w-[56px] shrink-0">{p.logoKey ? <ProjectLogo project={p} size={56} /> : <Poster name={p.name} ratio="9:16" caption={p.ratio} className="w-full" />}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="truncate text-[17px] font-semibold tracking-tight">{p.name}</h2>
                          <div className="mt-0.5 text-[12.5px] text-muted">{p.episodes.length} tập · {p.ratio}</div>
                          {p.note && <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-subtle">{p.note}</p>}
                        </div>
                        <div className="flex shrink-0 items-start gap-2">
                          <div className="flex flex-col items-end gap-1">
                            {isCurrent && <Badge tone="info" dot={false}>Đang chọn</Badge>}
                          </div>
                          <button
                            onClick={() => setEditing(p.id)}
                            className="pointer-events-auto relative z-20 rounded-lg border border-line-strong bg-surface p-1.5 text-subtle transition hover:border-accent hover:text-accent"
                            aria-label={`Sửa thông tin ${p.name}`}
                            title="Sửa thông tin dự án"
                          >
                            <Pencil size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between text-[12px]">
                          <span className="text-muted">{act ? `Tập ${act.ep}: ${act.stepLabel}` : "Chưa có tập nào bắt đầu"}</span>
                          <span className="font-mono tabular-nums text-subtle">{s.progress}%</span>
                        </div>
                        <Bar value={s.progress} />
                      </div>
                    </div>
                  </div>

                  {/* Các tập: bấm vào chip để mở thẳng tập đó */}
                  <div className="relative z-10 mt-4 flex flex-wrap gap-1.5">
                    {s.eps.slice(0, 14).map((e) => (
                      <button
                        key={e.ep}
                        onClick={() => open(p, e.ep)}
                        title={e.state === "todo" ? `${e.ep}: chưa bắt đầu` : `${e.ep}: ${e.stepLabel} (${e.progress}%)`}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-[12px] font-semibold transition hover:-translate-y-px ${e.state === "active" ? "border-accent/40 bg-accent/10 text-accent hover:border-accent" : e.state === "done" ? "border-ok/40 bg-ok/10 text-ok hover:border-ok" : "border-line-strong text-subtle hover:border-accent hover:text-fg"}`}
                      >
                        {e.ep}
                      </button>
                    ))}
                    {s.eps.length > 14 && <span className="px-1 py-1 text-[12px] text-subtle">+{s.eps.length - 14}</span>}
                  </div>

                  <div className="pointer-events-none relative z-10 mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3.5 text-[12.5px]">
                    <span className="text-muted">{s.clips ? `${s.eps.reduce((a, e) => a + e.done, 0)}/${s.clips} clip xong` : "Chưa có clip"}</span>
                    {s.todos > 0 && <Badge tone="warn"><AlertTriangle size={10} className="mr-0.5 inline" />{s.todos} việc cần xử lý</Badge>}
                    <span className="font-mono tabular-nums text-subtle">{money(s.cost)}</span>
                    <span className="ml-auto flex items-center gap-1 font-medium text-accent transition group-hover:gap-2">Mở dự án <ArrowRight size={14} /></span>
                  </div>
                </article>
              );
            })}

            {shown.length === 0 && (
              <div className="surface col-span-full rounded-2xl p-12 text-center">
                <div className="text-[15px] font-semibold">Không có dự án nào khớp</div>
                <p className="mt-1 text-[13px] text-muted">Thử bỏ bộ lọc, hoặc tạo dự án mới.</p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <Card title="Cần bạn xử lý" help="card.inbox" desc="Gộp từ mọi dự án" right={<Badge tone={inbox.length ? "warn" : "ok"}>{inbox.length}</Badge>}>
            {inbox.length === 0 && <p className="px-5 pb-4 text-[13px] text-muted">Không có việc nào đang chờ.</p>}
            <ul className="px-2 pb-2">
              {inbox.map((it, i) => {
                const proj = projects.find((x) => x.id === it.project);
                const tone = { warn: "text-warn bg-warn/10", err: "text-err bg-err/10", info: "text-accent bg-accent/10" }[it.tone];
                return (
                  <li key={it.id} className="reveal" style={{ "--i": i + 2 } as React.CSSProperties}>
                    <button
                      onClick={() => proj && open(proj, it.ep, it.href)}
                      className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-surface-2"
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}`}><ListTodo size={15} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium">{it.text}</span>
                        <span className="block truncate text-xs text-subtle">{proj?.name} · {it.ep} · {it.sub}</span>
                      </span>
                      <ArrowRight size={14} className="text-subtle opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card title="Hoạt động gần đây">
            {activity.length === 0 && <p className="px-5 pb-4 text-[13px] text-muted">Chưa có hoạt động nào.</p>}
            <ul className="px-5 pb-4">
              {activity.map((a, i) => (
                <li key={i} className="relative flex gap-3 py-2.5">
                  {i < activity.length - 1 && <span className="absolute left-[5px] top-6 h-full w-px bg-line" />}
                  <span className="relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 border-accent bg-surface" />
                  <div className="min-w-0 flex-1 text-[13px]">
                    <div><span className="font-medium">{a.who}</span> <span className="text-muted">{a.what}</span></div>
                    <div className="text-[11.5px] text-subtle">{a.where} · {a.t}</div>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <p className="px-1 text-[12px] text-subtle">Đang làm: <span className="font-medium text-muted">{current.name} · Tập {currentEp}</span></p>
        </div>
      </div>

      <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
      <EditProjectDialog projectId={editing} onClose={() => setEditing(null)} />
    </Page>
  );
}
