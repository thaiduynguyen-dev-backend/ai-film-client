"use client";

import Link from "next/link";
import { ArrowLeft, Calculator, RotateCcw, TriangleAlert } from "lucide-react";
import { DEFAULT_PRICES, MODELS, claudeCost, gptCost, reviewInTok, useCostState, type Price } from "@/lib/agentCost";

const usd = (n: number) => `$${n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US")}`.replace(".", ",");
const num = (n: number) => n.toLocaleString("vi-VN");
/** Ước tính tiếng Việt khoảng 3 ký tự mỗi token (chỉ để hình dung độ dài, không phải số đo). */
const CHARS_PER_TOKEN = 3;
/** Số token lớn viết gọn: 1,2 triệu, 340 nghìn. */
const fmtTok = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(".", ",")} triệu` : n >= 1e3 ? `${Math.round(n / 1e3)} nghìn` : String(Math.round(n)));

/** Thanh kéo kèm ô nhập số, kéo hoặc gõ đều được. */
function Slider({ label, hint, value, min, max, step = 1, unit, onChange }: { label: string; hint?: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label className="text-[13px] font-medium">{label}</label>
        <span className="flex items-center gap-1.5">
          <input type="number" value={value} min={min} step={step} onChange={(e) => onChange(Math.max(min, Number(e.target.value) || 0))} className="h-8 w-[92px] rounded-lg border border-line-strong bg-surface px-2 text-right font-mono text-[13px] outline-none focus:border-accent" aria-label={label} />
          {unit && <span className="w-9 text-[12px] text-muted">{unit}</span>}
        </span>
      </div>
      <input type="range" value={Math.min(value, max)} min={min} max={max} step={step} onChange={(e) => onChange(Number(e.target.value))} className="mt-1.5 w-full accent-[var(--accent)]" aria-label={`${label} (thanh kéo)`} />
      {hint && <p className="text-[11.5px] text-subtle">{hint}</p>}
    </div>
  );
}

export default function AgentCost() {
  const [s, set, reset] = useCostState();
  const patchPrice = (key: string, p: Partial<Price>) => set({ prices: { ...s.prices, [key]: { ...s.prices[key], ...p } } });
  const gptRun = gptCost(s);
  const all = [
    ...MODELS.map((m) => ({ key: m.key, label: m.label, id: m.id, p: s.prices[m.key] })),
    ...s.custom.map((c, i) => ({ key: `c${i}`, label: c.label || `Model ${i + 1}`, id: "nhập tay", p: { in: c.in, out: c.out, read: c.in, write: c.in, factor: 1 } as Price })),
  ];
  const rows = all.map((m) => {
    const c = claudeCost(s, m.p);
    const runAll = c.run + gptRun;
    const month = runAll * s.runs * s.days;
    const perDayMax = runAll > 0 && s.days > 0 ? s.budget / s.days / runAll : Infinity;
    return { m, c, runAll, month, perDayMax };
  });
  const maxMonth = Math.max(s.budget, ...rows.map((r) => r.month), 1);

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
      <Link href="/agent" className="inline-flex items-center gap-1.5 text-[13px] text-muted transition hover:text-fg"><ArrowLeft size={14} /> Quay lại Agent</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent/12 text-accent"><Calculator size={22} /></span>
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Chi phí agent</h1>
          <p className="text-[13.5px] text-muted">Kéo các thanh để xem tiền mỗi tập, mỗi ngày, mỗi tháng của từng model (Claude, OpenAI) và so với ngân sách.</p>
        </div>
        <button onClick={reset} className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium transition hover:bg-surface-2"><RotateCcw size={14} /> Về mặc định</button>
      </div>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        <div className="space-y-5 self-start rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-[15px] font-semibold">Mỗi lần chạy (1 tập)</h2>
          <Slider label="Skill + system" hint={`Phần lặp lại mỗi lần gọi (skill kịch bản cắt 24.000 ký tự) · ≈ ${num(s.sys * CHARS_PER_TOKEN)} ký tự`} value={s.sys} min={0} max={60000} step={500} unit="token" onChange={(v) => set({ sys: v })} />
          <Slider label="Ý tưởng + yêu cầu" hint={`≈ ${num(s.brief * CHARS_PER_TOKEN)} ký tự`} value={s.brief} min={0} max={20000} step={100} unit="token" onChange={(v) => set({ brief: v })} />
          <Slider label="Kịch bản mỗi lần viết" hint={`Đầu ra của Claude, chưa kể suy nghĩ · ≈ ${num(s.out * CHARS_PER_TOKEN)} ký tự`} value={s.out} min={500} max={30000} step={250} unit="token" onChange={(v) => set({ out: v })} />
          <Slider label="Suy nghĩ cộng thêm" hint="Thinking tính như output (ước đoán, đo thật rồi sửa)" value={s.think} min={0} max={300} step={5} unit="%" onChange={(v) => set({ think: v })} />
          <Slider label="Số vòng sửa" hint="Mỗi vòng: một model review rồi model viết sửa" value={s.rounds} min={0} max={5} unit="vòng" onChange={(v) => set({ rounds: v })} />
          <label className="flex items-center gap-2.5 text-[13px]"><input type="checkbox" checked={s.cache} onChange={(e) => set({ cache: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" /> Bật prompt cache cho phần skill lặp lại</label>

          <h2 className="border-t border-line pt-4 text-[15px] font-semibold">Khối lượng và hạn mức</h2>
          <Slider label="Số tập mỗi ngày" value={s.runs} min={1} max={100} unit="tập" onChange={(v) => set({ runs: v })} />
          <Slider label="Số ngày chạy mỗi tháng" value={s.days} min={1} max={31} unit="ngày" onChange={(v) => set({ days: v })} />
          <Slider label="Ngân sách mỗi tháng" hint="Đường vạch trên biểu đồ. Vượt thì thanh đổi sang đỏ." value={s.budget} min={0} max={2000} step={10} unit="USD" onChange={(v) => set({ budget: v })} />
        </div>

        <div className="space-y-5">
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead>
                <tr className="border-b border-line text-left text-[12px] text-muted">
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-3 py-3 text-right font-medium">Token vào<span className="block text-[10.5px] font-normal text-subtle">mỗi tập</span></th>
                  <th className="px-3 py-3 text-right font-medium">Token ra<span className="block text-[10.5px] font-normal text-subtle">mỗi tập</span></th>
                  <th className="px-3 py-3 text-right font-medium">Mỗi tập</th>
                  <th className="px-3 py-3 text-right font-medium">Mỗi ngày</th>
                  <th className="px-3 py-3 text-right font-medium">Mỗi tháng</th>
                  <th className="px-4 py-3 font-medium">So với ngân sách {usd(s.budget)}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ m, c, runAll, month, perDayMax }) => {
                  const over = month > s.budget;
                  return (
                    <tr key={m.key} className="border-b border-line last:border-0 align-top">
                      <td className="px-4 py-3"><b className="font-semibold">{m.label}</b><span className="block font-mono text-[11px] text-subtle">{m.id}</span></td>
                      <td className="px-3 py-3 text-right font-mono">{num(Math.round(c.tin))}<span className="block text-[10.5px] font-sans text-subtle">{c.calls} lần gọi</span></td>
                      <td className="px-3 py-3 text-right font-mono">{num(Math.round(c.tout))}<span className="block text-[10.5px] font-sans text-subtle">≈ {num(Math.round((c.tout * CHARS_PER_TOKEN) / 100) * 100)} ký tự</span></td>
                      <td className="px-3 py-3 text-right font-mono">{usd(runAll)}</td>
                      <td className="px-3 py-3 text-right font-mono">{usd(runAll * s.runs)}</td>
                      <td className={`px-3 py-3 text-right font-mono font-semibold ${over ? "text-err" : ""}`}>{usd(month)}</td>
                      <td className="px-4 py-3">
                        <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-3">
                          <div className={`h-full rounded-full ${over ? "bg-err" : "bg-accent"}`} style={{ width: `${Math.min(100, (month / maxMonth) * 100)}%` }} />
                          <span className="absolute inset-y-0 w-0.5 bg-fg/70" style={{ left: `${Math.min(100, (s.budget / maxMonth) * 100)}%` }} title="Ngân sách" />
                        </div>
                        <p className="mt-1 text-[11.5px] text-muted">{over ? <span className="text-err">Vượt {usd(month - s.budget)}. </span> : ""}Trong ngân sách chạy được tối đa {Number.isFinite(perDayMax) ? `${Math.floor(perDayMax)} tập mỗi ngày` : "không giới hạn"}.</p>
                        <p className="text-[11px] text-subtle">Cả tháng: {fmtTok(c.tin * s.runs * s.days)} token vào · {fmtTok(c.tout * s.runs * s.days)} ra{s.cache ? ` · không cache ${usd(c.noCache)}/tập` : ""}</p>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {gptRun === 0 && (
            <p className="flex items-start gap-2 rounded-xl border border-warn/30 bg-warn/5 px-3.5 py-2.5 text-[12.5px] text-muted"><TriangleAlert size={15} className="mt-0.5 shrink-0 text-warn" /> Chưa cộng review OpenAI vì chưa nhập giá OpenAI bên dưới. Số trên mới là phần Claude.</p>
          )}

          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-[15px] font-semibold">Review bằng OpenAI (nhập giá model OpenAI)</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Slider label="Giá input" value={s.gptIn} min={0} max={50} step={0.05} unit="$/M" onChange={(v) => set({ gptIn: v })} />
              <Slider label="Giá output" value={s.gptOut} min={0} max={200} step={0.1} unit="$/M" onChange={(v) => set({ gptOut: v })} />
              <div>
                <div className="flex items-baseline justify-between gap-3"><span className="text-[13px] font-medium">Token vào mỗi lần review</span><span className="font-mono text-[13px]">{num(reviewInTok(s))} token</span></div>
                <p className="mt-1 text-[11.5px] text-subtle">Tự tính từ cột bên trái: ý tưởng ({num(s.brief)}) + kịch bản ({num(s.out)}) + lời dặn của người review (500). Sửa hai thanh đó thì số này đổi theo.</p>
              </div>
              <Slider label="Token ra mỗi lần review" value={s.gptOutTok} min={0} max={10000} step={100} unit="token" onChange={(v) => set({ gptOutTok: v })} />
            </div>
            <p className="mt-2 text-[12px] text-muted">Review OpenAI {usd(gptRun)} mỗi tập = {s.rounds} lần review × ({num(reviewInTok(s))} token vào × {s.gptIn} + {num(s.gptOutTok)} token ra × {s.gptOut}) ÷ 1 triệu.</p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-[15px] font-semibold">Model khác làm người viết (OpenAI, v.v.)</h2>
            <p className="mt-1 text-[12px] text-muted">Nhập tên và giá để thêm một dòng vào bảng trên. Tính như không dùng cache.</p>
            <div className="mt-3 space-y-2">
              {s.custom.map((c, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <input value={c.label} placeholder="Tên model" onChange={(e) => set({ custom: s.custom.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} className="h-9 w-full sm:w-[200px] rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] outline-none focus:border-accent" aria-label="Tên model" />
                  <label className="flex items-center gap-1.5 text-[12px] text-muted">Input <input type="number" step="any" min={0} value={c.in} onChange={(e) => set({ custom: s.custom.map((x, j) => (j === i ? { ...x, in: Math.max(0, Number(e.target.value) || 0) } : x)) })} className="h-9 w-[84px] rounded-lg border border-line-strong bg-surface px-2 text-right font-mono outline-none focus:border-accent" /> $/M</label>
                  <label className="flex items-center gap-1.5 text-[12px] text-muted">Output <input type="number" step="any" min={0} value={c.out} onChange={(e) => set({ custom: s.custom.map((x, j) => (j === i ? { ...x, out: Math.max(0, Number(e.target.value) || 0) } : x)) })} className="h-9 w-[84px] rounded-lg border border-line-strong bg-surface px-2 text-right font-mono outline-none focus:border-accent" /> $/M</label>
                  <button onClick={() => set({ custom: s.custom.filter((_, j) => j !== i) })} className="text-[12.5px] text-err hover:underline">Xóa</button>
                </div>
              ))}
            </div>
            <button onClick={() => set({ custom: [...s.custom, { label: "", in: 0, out: 0 }] })} className="mt-3 inline-flex h-9 items-center rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium transition hover:bg-surface-2">+ Thêm model</button>
          </div>

          {(() => {
            const ex = rows[1] ?? rows[0];
            if (!ex) return null;
            const k = ex.m.p.factor;
            return (
              <details className="rounded-2xl border border-line bg-surface p-5" open>
                <summary className="cursor-pointer text-[15px] font-semibold">Cách tính (ví dụ với {ex.m.label})</summary>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-[13px] leading-relaxed">
                  <li>Mỗi tập, Claude gọi <b>{ex.c.calls} lần</b>: 1 lần viết + {s.rounds} lần sửa. Mỗi lần gọi đều gửi lại phần skill ({num(s.sys)} token).</li>
                  <li>Token vào tổng = lần viết ({num(s.sys + s.brief)}) + {s.rounds} lần sửa × ({num(s.sys + s.brief + s.out + s.rev)}, vì lần sửa còn nhận kịch bản cũ và review) = <b>{num(Math.round(ex.c.tin / k))}</b>.</li>
                  <li>Token ra tổng = {ex.c.calls} lần × {num(s.out)} × (1 + {s.think}% suy nghĩ) = <b>{num(Math.round(ex.c.tout / k))}</b>.</li>
                  <li>Tiền Claude = (vào × {ex.m.p.in} + ra × {ex.m.p.out}) ÷ 1 triệu{s.cache ? ", trong đó phần skill lặp lại được tính giá cache nên rẻ hơn" : ""} = <b>{usd(ex.c.run)}</b> mỗi tập.</li>
                  <li>Tiền review OpenAI = <b>{usd(gptRun)}</b> mỗi tập (khung bên trên).</li>
                  <li>Mỗi tập = {usd(ex.c.run)} + {usd(gptRun)} = <b>{usd(ex.runAll)}</b>. Mỗi ngày = {usd(ex.runAll)} × {s.runs} tập = <b>{usd(ex.runAll * s.runs)}</b>. Mỗi tháng = {usd(ex.runAll * s.runs)} × {s.days} ngày = <b>{usd(ex.month)}</b>.</li>
                </ol>
                <p className="mt-2 text-[12px] text-subtle">Cột bên trái là số token và khối lượng bạn giả định, cột này nhân chúng với bảng giá. Bảng so sánh phía trên dùng cùng công thức cho mọi model.</p>
              </details>
            );
          })()}

          <details className="rounded-2xl border border-line bg-surface p-5">
            <summary className="cursor-pointer text-[15px] font-semibold">Bảng giá Claude (USD mỗi triệu token, sửa được)</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[560px] text-[12.5px]">
                <thead><tr className="text-left text-muted"><th className="py-1.5 font-medium">Model</th><th className="font-medium">Input</th><th className="font-medium">Output</th><th className="font-medium">Cache đọc</th><th className="font-medium">Cache ghi</th><th className="font-medium">Hệ số token</th></tr></thead>
                <tbody>
                  {MODELS.map((m) => (
                    <tr key={m.key} className="border-t border-line">
                      <td className="py-2"><b className="font-semibold">{m.label}</b><span className="block text-[11px] text-subtle">{m.note}</span></td>
                      {(["in", "out", "read", "write", "factor"] as const).map((f) => (
                        <td key={f}><input type="number" step="any" min={0} value={s.prices[m.key][f]} onChange={(e) => patchPrice(m.key, { [f]: Math.max(0, Number(e.target.value) || 0) })} className="h-8 w-[78px] rounded-lg border border-line-strong bg-surface px-2 text-right font-mono outline-none focus:border-accent" aria-label={`${m.label} ${f}`} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <button onClick={() => set({ prices: DEFAULT_PRICES })} className="mt-3 text-[12.5px] text-accent hover:underline">Khôi phục giá mặc định</button>
              <p className="mt-2 text-[11.5px] text-subtle">Nguồn: tài liệu model của Anthropic, tra ngày 10/12/2026. Giá cache ghi của Opus và Sonnet suy ra bằng 1,25 lần giá input. Giá cache của Haiku là ước tính. Hãy đối chiếu với trang giá chính thức.</p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
