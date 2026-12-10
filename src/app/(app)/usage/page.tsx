"use client";

import { useState } from "react";
import { useUsage, usd, type Usage } from "@/lib/usage";

const TABS = [["overview", "Tổng quan"], ["days", "Theo ngày"], ["models", "Theo model"], ["users", "Theo người"]] as const;
const RANGES = [7, 30, 90] as const;
const COLOR = { video: "#3b8cff", image: "#22d3ee", agent: "#f5a524" } as const;
const NAME = { video: "Video Seedance", image: "Ảnh Seedream", agent: "AI Agent" } as const;
const KINDS = ["video", "image", "agent"] as const;
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const num = (n: number) => n.toLocaleString("vi-VN");

function Card({ label, b, sub }: { label: string; b: Usage["all"]; sub?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="text-[12.5px] text-muted">{label}</div>
      <div className="mt-1 text-[28px] font-semibold leading-none tabular-nums tracking-tight">{usd(b.total)}</div>
      {sub && <div className="mt-1 text-[11.5px] text-subtle">{sub}</div>}
      <div className="mt-3 space-y-1 text-[12.5px]">
        {KINDS.map((k) => (
          <div key={k} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-muted"><i className="inline-block h-2 w-2 rounded-full" style={{ background: COLOR[k] }} />{NAME[k]}</span>
            <span className="tabular-nums">{usd(b[k])}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Cột chồng theo ngày: video, ảnh, agent. Cuộn ngang được trên màn hẹp. */
function Chart({ u }: { u: Usage }) {
  const max = Math.max(0.01, ...u.series.map((d) => d.total));
  const wide = u.series.length > 30;
  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex h-[220px] items-end gap-[3px]" style={{ minWidth: Math.max(u.series.length * (wide ? 10 : 22), 280) }}>
        {u.series.map((d) => (
          <div key={d.date} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" title={`${dm(d.date)}: ${usd(d.total)}`}>
            <div className="flex w-full flex-col-reverse overflow-hidden rounded-t" style={{ height: `${(d.total / max) * 100}%`, minHeight: d.total > 0 ? 2 : 0 }}>
              {KINDS.map((k) => d[k] > 0 && <div key={k} style={{ height: `${(d[k] / d.total) * 100}%`, background: COLOR[k] }} />)}
            </div>
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-line-strong bg-surface-2 px-2.5 py-1.5 text-[12px] shadow-lg group-hover:block">
              <div className="font-medium">{dm(d.date)} · {usd(d.total)}</div>
              {KINDS.map((k) => d[k] > 0 && <div key={k} className="text-muted">{NAME[k]} {usd(d[k])}</div>)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11.5px] text-subtle" style={{ minWidth: Math.max(u.series.length * (wide ? 10 : 22), 280) }}>
        <span>{dm(u.series[0].date)}</span>
        <span>{dm(u.series[Math.floor(u.series.length / 2)].date)}</span>
        <span>{dm(u.series[u.series.length - 1].date)}</span>
      </div>
    </div>
  );
}

const th = "px-3 py-2 text-left text-[12px] font-medium text-muted";
const td = "px-3 py-2 tabular-nums";

export default function UsagePage() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("overview");
  const [days, setDays] = useState<(typeof RANGES)[number]>(30);
  const u = useUsage(days, 30_000);
  const rangeTotal = u ? u.series.reduce((s, d) => s + d.total, 0) : 0;

  return (
    <div className="mx-auto w-full max-w-[1120px] px-4 pb-16 pt-6 sm:px-8 sm:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-grad text-[26px] font-semibold tracking-tight sm:text-[32px]">Chi tiêu</h1>
          <p className="mt-0.5 text-[13.5px] text-muted">Tiền đã tiêu ở BytePlus (video, ảnh) và AI Agent. Tính theo giờ Việt Nam.</p>
        </div>
        <div className="flex gap-1 rounded-full bg-surface-2 p-1" role="group" aria-label="Khoảng thời gian">
          {RANGES.map((r) => (
            <button key={r} onClick={() => setDays(r)} aria-pressed={days === r} className={`rounded-full px-3 py-1 text-[13px] transition ${days === r ? "bg-surface-3 font-medium text-fg" : "text-muted hover:text-fg"}`}>{r} ngày</button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`-mb-px shrink-0 border-b-2 px-3.5 py-2.5 text-[14px] transition ${tab === k ? "border-accent font-medium text-fg" : "border-transparent text-muted hover:text-fg"}`}>{l}</button>
        ))}
      </div>

      {!u ? (
        <p className="mt-10 text-center text-[14px] text-muted">Đang tải chi tiêu… Nếu mãi không hiện, kiểm tra server đã chạy và đã đăng nhập.</p>
      ) : (
        <div className="mt-5">
          {tab === "overview" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Card label="Hôm nay" b={u.today} />
                <Card label="Tháng này" b={u.month} />
                <Card label="Từ trước tới nay" b={u.all} sub={`BytePlus ${usd(u.all.byteplus)} · Agent ${usd(u.all.agent)}`} />
              </div>
              <div className="rounded-2xl border border-line bg-surface p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[15px] font-semibold">{days} ngày gần nhất · {usd(rangeTotal)}</h2>
                  <div className="flex flex-wrap gap-3 text-[12px] text-muted">
                    {KINDS.map((k) => <span key={k} className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full" style={{ background: COLOR[k] }} />{NAME[k]}</span>)}
                  </div>
                </div>
                <Chart u={u} />
              </div>
            </div>
          )}

          {tab === "days" && (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full min-w-[560px] text-[13.5px]">
                <thead className="border-b border-line"><tr><th className={th}>Ngày</th><th className={th}>Video</th><th className={th}>Ảnh</th><th className={th}>Agent</th><th className={th}>Tổng</th><th className={th}>Lượt</th></tr></thead>
                <tbody>
                  {[...u.series].reverse().map((d) => (
                    <tr key={d.date} className={`border-b border-line/60 last:border-0 ${d.total === 0 ? "text-subtle" : ""}`}>
                      <td className={td}>{dm(d.date)}/{d.date.slice(0, 4)}</td>
                      <td className={td}>{usd(d.video)}</td><td className={td}>{usd(d.image)}</td><td className={td}>{usd(d.agent)}</td>
                      <td className={`${td} font-semibold`}>{usd(d.total)}</td><td className={td}>{d.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "models" && (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full min-w-[560px] text-[13.5px]">
                <thead className="border-b border-line"><tr><th className={th}>Loại</th><th className={th}>Model</th><th className={th}>Lượt</th><th className={th}>Token vào / ra</th><th className={th}>Tiền</th></tr></thead>
                <tbody>
                  {u.models.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-muted">Chưa có chi tiêu nào.</td></tr>}
                  {u.models.map((m) => (
                    <tr key={m.kind + m.model} className="border-b border-line/60 last:border-0">
                      <td className={td}><span className="flex items-center gap-1.5"><i className="inline-block h-2 w-2 rounded-full" style={{ background: COLOR[m.kind] }} />{NAME[m.kind]}</span></td>
                      <td className="px-3 py-2 font-mono text-[12.5px]">{m.model}</td>
                      <td className={td}>{num(m.count)}</td>
                      <td className={td}>{m.inTok || m.outTok ? `${num(m.inTok)} / ${num(m.outTok)}` : "-"}</td>
                      <td className={`${td} font-semibold`}>{usd(m.usd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "users" && (
            <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
              <table className="w-full min-w-[560px] text-[13.5px]">
                <thead className="border-b border-line"><tr><th className={th}>Người</th><th className={th}>Video</th><th className={th}>Ảnh</th><th className={th}>Agent</th><th className={th}>Tổng</th><th className={th}>Lượt</th></tr></thead>
                <tbody>
                  {u.users.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-muted">Chưa có chi tiêu nào.</td></tr>}
                  {u.users.map((x) => (
                    <tr key={x.id} className="border-b border-line/60 last:border-0">
                      <td className="px-3 py-2">{x.name}</td>
                      <td className={td}>{usd(x.video)}</td><td className={td}>{usd(x.image)}</td><td className={td}>{usd(x.agent)}</td>
                      <td className={`${td} font-semibold`}>{usd(x.total)}</td><td className={td}>{x.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
