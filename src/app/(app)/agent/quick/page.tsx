"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUp, Bot, Calculator, Check, Copy, FolderPlus, Loader2, ShieldCheck, TriangleAlert, Wand2 } from "lucide-react";
import NewProjectDialog from "@/components/NewProjectDialog";
import { useToast } from "@/components/Toast";
import type { Project } from "@/lib/workspace";

type AgentModel = { id: string; provider: "anthropic" | "openai"; model: string; priceIn: number; priceOut: number; ready: boolean };
/** Model mặc định: Haiku nếu có, không thì model có giá thấp nhất trong số model đã có key (để thử không tốn tiền). */
const defaultModel = (models: AgentModel[]) => {
  const haiku = models.find((m) => /haiku/i.test(m.model));
  if (haiku) return haiku.id;
  const priced = models.filter((m) => m.ready && (m.priceIn > 0 || m.priceOut > 0)).sort((a, b) => a.priceIn + a.priceOut - (b.priceIn + b.priceOut));
  return priced[0]?.id;
};
type Status = { mock: boolean; models: AgentModel[]; writer: string; reviewer: string; maxUsd: number; maxRounds: number };
type Step = { id: number; role: "writer" | "reviewer" | "reviser"; label: string; provider: string; model: string; status: "running" | "done" | "failed"; text: string; inTok: number; outTok: number; costUsd: number | null; ms: number };
type Run = { id: string; status: "running" | "done" | "failed"; idea: string; ratio: string; mock: boolean; writer: string; reviewer: string; steps: Step[]; result?: string; error?: string; costUsd: number | null };

const PROVIDER = {
  anthropic: { name: "Claude", cls: "bg-[#d97757]/15 text-[#e08a6c]" },
  openai: { name: "OpenAI", cls: "bg-[#10a37f]/15 text-[#34c9a3]" },
} as const;
const providerOf = (id: string) => (id.startsWith("openai:") ? "openai" : "anthropic");
const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2).replace(".", ",")}`;
const msg = async (res: Response) => {
  const b = await res.json().catch(() => null);
  const m = b?.message;
  return (Array.isArray(m) ? m.join(", ") : m) || `Máy chủ trả lỗi ${res.status}.`;
};

function AgentInner() {
  const toast = useToast();
  const params = useSearchParams();
  const [idea, setIdea] = useState(params.get("idea") ?? "");
  const [ratio, setRatio] = useState<Project["ratio"]>(params.get("ratio") === "16:9" ? "16:9" : "9:16");
  const [episodes, setEpisodes] = useState(1);
  const [writer, setWriter] = useState("");
  const [reviewer, setReviewer] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const [starting, setStarting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/agent/status").then((r) => (r.ok ? r.json() : null)).then((s) => { if (alive && s && Array.isArray(s.models)) { setStatus(s); const pick = defaultModel(s.models) ?? s.writer; setWriter(pick); setReviewer(pick); } }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  // Đang chạy thì hỏi tiến độ mỗi 1,2 giây
  const runId = run?.id;
  const runStatus = run?.status;
  useEffect(() => {
    if (!runId || runStatus !== "running") return;
    const t = setInterval(async () => {
      try {
        const res = await fetch(`/api/agent/runs/${runId}`);
        if (!res.ok) throw new Error(await msg(res));
        setRun((await res.json()) as Run);
      } catch (e) {
        clearInterval(t);
        toast({ title: "Mất liên lạc với agent", desc: (e as Error).message, tone: "error" });
      }
    }, 1200);
    return () => clearInterval(t);
  }, [runId, runStatus, toast]);

  const go = async () => {
    if (!idea.trim() || starting || run?.status === "running") return;
    setStarting(true);
    setRun(null);
    try {
      const res = await fetch("/api/agent/runs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idea, ratio, episodes, writer, reviewer }) });
      if (!res.ok) throw new Error(await msg(res));
      const r = (await res.json()) as Run;
      setRun(r);
    } catch (e) {
      toast({ title: "Không chạy được agent", desc: (e as Error).message, tone: "error" });
    } finally {
      setStarting(false);
    }
  };

  const copy = async () => {
    if (!run?.result) return;
    try { await navigator.clipboard.writeText(run.result); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { toast({ title: "Không chép được", tone: "error" }); }
  };

  const running = run?.status === "running";

  return (
    <div className="mx-auto w-full max-w-[980px] px-4 pb-16 pt-8 sm:px-8 sm:pt-14">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent"><Bot size={22} /></span>
        <div>
          <h1 className="text-grad text-[24px] font-semibold tracking-[-0.02em] sm:text-[30px]">Agent viết kịch bản</h1>
          <p className="text-[13.5px] text-muted">Một model viết, một model review chéo, rồi sửa theo review. Chọn Claude hoặc OpenAI cho từng vai.</p>
        </div>
        <Link href="/agent/cost" className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg sm:ml-auto border border-line-strong bg-surface px-3 text-[13px] font-medium transition hover:bg-surface-2"><Calculator size={14} /> Chi phí và hạn mức</Link>
      </div>

      {status && (() => {
        const w = status.models.find((m) => m.id === writer);
        const r = status.models.find((m) => m.id === reviewer);
        const mock = !(w?.ready && r?.ready);
        const priced = !!w && !!r && (w.priceIn > 0 || w.priceOut > 0 || r.priceIn > 0 || r.priceOut > 0);
        const miss = [w && !w.ready ? (w.provider === "anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY") : "", r && !r.ready ? (r.provider === "anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_API_KEY") : ""].filter((x, i, a) => x && a.indexOf(x) === i);
        const sel = "h-9 min-w-[200px] rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-fg";
        // Xếp hạng giá giữa các model đã có giá: đắt nhất, vừa, rẻ nhất
        const ranked = status.models.filter((m) => m.priceIn > 0 || m.priceOut > 0).sort((x, y) => y.priceIn + y.priceOut - (x.priceIn + x.priceOut));
        const TIER = { cheap: { name: "Rẻ nhất", color: "#22c55e" }, mid: { name: "Vừa", color: "#f5a524" }, high: { name: "Đắt nhất", color: "#f87171" }, none: { name: "Chưa có giá", color: "#8b95a7" } } as const;
        const tierOf = (m: AgentModel) => {
          const i = ranked.findIndex((x) => x.id === m.id);
          const t = TIER[i < 0 ? "none" : ranked.length < 2 ? "mid" : i === 0 ? "high" : i === ranked.length - 1 ? "cheap" : "mid"];
          return { ...t, price: i < 0 ? "" : `$${m.priceIn}/$${m.priceOut} mỗi 1M token` };
        };
        const opt = (m: AgentModel) => { const t = tierOf(m); return <option key={m.id} value={m.id} style={{ color: t.color }}>{PROVIDER[m.provider].name} · {m.model} · {t.name}{t.price ? ` · ${t.price}` : ""}{m.ready ? "" : " (thiếu key)"}</option>; };
        // Nhãn nổi bật bên cạnh ô chọn (ô chọn gốc của trình duyệt không tô màu được từng phần chữ)
        const badge = (m?: AgentModel) => { if (!m) return null; const t = tierOf(m); return <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold" style={{ color: t.color, background: `color-mix(in srgb, ${t.color} 16%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${t.color} 40%, transparent)` }}>{t.name}{t.price && <span className="font-normal opacity-80">{t.price}</span>}</span>; };
        return (
          <div className={`mt-5 rounded-xl border px-4 py-3 text-[12.5px] ${mock ? "border-warn/30 bg-warn/5" : "border-ok/25 bg-ok/5"}`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {mock ? <TriangleAlert size={15} className="text-warn" /> : <ShieldCheck size={15} className="text-ok" />}
              <b className="font-semibold">{mock ? "Chế độ mô phỏng: không gọi model, không tốn tiền." : "Chế độ thật: tốn tiền theo token."}</b>
              <label className="flex items-center gap-2 text-muted">Viết
                <select value={writer} onChange={(e) => setWriter(e.target.value)} className={sel} aria-label="Model viết">{status.models.map(opt)}</select>
                {badge(w)}
              </label>
              <label className="flex items-center gap-2 text-muted">Review
                <select value={reviewer} onChange={(e) => setReviewer(e.target.value)} className={sel} aria-label="Model review">{status.models.map(opt)}</select>
                {badge(r)}
              </label>
            </div>
            <p className="mt-2 text-muted">
              {miss.length ? `Thiếu ${miss.join(" và ")} trong .env của server. ` : ""}Tối đa {status.maxRounds} vòng sửa{priced ? `, dừng ở ${usd(status.maxUsd)}` : ", chưa có giá nên chưa tính tiền và chưa dừng theo hạn mức (khai giá trong AGENT_MODELS)"}.
            </p>
          </div>
        );
      })()}

      <div className="mt-5 rounded-[22px] border border-line-strong bg-surface p-5 transition focus-within:border-accent/60">
        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void go(); } }}
          placeholder="Ý tưởng truyện: nhân vật, bối cảnh, mâu thuẫn chính, kết tập mong muốn…"
          rows={5}
          className="block w-full resize-none bg-transparent px-1 text-[16px] leading-relaxed outline-none placeholder:text-subtle"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1" role="group" aria-label="Tỉ lệ khung hình">
              {(["9:16", "16:9"] as const).map((r) => (
                <button key={r} onClick={() => setRatio(r)} aria-pressed={ratio === r} className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${ratio === r ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>{r}</button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-[13px] text-muted">Số tập
              <select value={episodes} onChange={(e) => setEpisodes(Number(e.target.value))} className="h-9 rounded-lg border border-line-strong bg-surface px-2.5 text-[13px]">
                {[1, 2, 3, 4, 5, 6, 8].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-[12px] text-subtle sm:block">Ctrl + Enter để chạy</span>
            <button onClick={() => void go()} disabled={!idea.trim() || starting || running} className="inline-flex h-11 items-center gap-2 rounded-full bg-[image:var(--grad)] px-5 text-[14px] font-semibold text-accent-ink shadow-[0_10px_28px_-8px_var(--accent)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40">
              {running || starting ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={18} strokeWidth={2.4} />} {running ? "Đang chạy…" : "Chạy agent"}
            </button>
          </div>
        </div>
      </div>

      {run && (
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-semibold">Tiến trình</h2>
            <span className="text-[12.5px] text-muted">{run.costUsd !== null ? `Đã chi ${usd(run.costUsd)}` : run.mock ? "Mô phỏng, $0" : "Chưa tính tiền"}</span>
          </div>
          <ol className="space-y-3">
            {run.steps.map((s) => (
              <li key={s.id} className="rounded-2xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2.5 text-[13px]">
                  <span className={`rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${PROVIDER[providerOf(s.role === "reviewer" ? run.reviewer : run.writer)].cls}`}>{PROVIDER[providerOf(s.role === "reviewer" ? run.reviewer : run.writer)].name}</span>
                  <b className="font-semibold">{s.label}</b>
                  <span className="font-mono text-[11.5px] text-subtle">{s.model}</span>
                  <span className="ml-auto flex items-center gap-3 text-[12px] text-muted">
                    {s.status === "running" ? <span className="inline-flex items-center gap-1.5 text-accent"><Loader2 size={13} className="animate-spin" /> Đang làm…</span> : s.status === "failed" ? <span className="text-err">Lỗi</span> : (
                      <>
                        {s.provider !== "mock" && <span>{s.inTok.toLocaleString("vi-VN")} vào · {s.outTok.toLocaleString("vi-VN")} ra</span>}
                        <span>{(s.ms / 1000).toFixed(1)}s</span>
                        {s.costUsd !== null && <b className="font-semibold text-fg">{usd(s.costUsd)}</b>}
                      </>
                    )}
                  </span>
                </div>
                {s.text && <pre className="mt-3 max-h-[320px] overflow-auto whitespace-pre-wrap rounded-xl bg-surface-2 p-3.5 font-sans text-[13.5px] leading-relaxed">{s.text}</pre>}
              </li>
            ))}
          </ol>
          {run.status === "failed" && <div role="alert" className="mt-3 rounded-xl border border-err/30 bg-err/5 p-3.5 text-[13px] text-err">{run.error || "Agent dừng giữa chừng."}</div>}
        </section>
      )}

      {run?.status === "done" && run.result && (
        <section className="mt-8 rounded-2xl border border-accent/40 bg-accent/5 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold"><Wand2 size={17} className="text-accent" /> Kịch bản cuối</h2>
            <div className="ml-auto flex gap-2">
              <button onClick={() => void copy()} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium transition hover:bg-surface-2">{copied ? <Check size={14} /> : <Copy size={14} />} {copied ? "Đã chép" : "Chép"}</button>
              <button onClick={() => setCreating(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-accent-ink transition hover:brightness-110"><FolderPlus size={14} /> Tạo dự án từ ý tưởng này</button>
            </div>
          </div>
          <pre className="mt-3 max-h-[480px] overflow-auto whitespace-pre-wrap rounded-xl bg-surface p-4 font-sans text-[14px] leading-relaxed">{run.result}</pre>
          <p className="mt-2 text-[12px] text-subtle">Kịch bản chưa tự nhập vào dự án. Chép rồi đưa vào xlsx của skill kịch bản, hoặc tạo dự án rồi nhập ở bước Kịch bản.</p>
        </section>
      )}

      <NewProjectDialog key={`np-${creating}`} open={creating} onClose={() => setCreating(false)} initial={{ name: idea.trim().split(/\r?\n/)[0].slice(0, 40).trim(), note: idea.trim(), ratio }} />
    </div>
  );
}

export default function AgentPage() {
  return <Suspense fallback={null}><AgentInner /></Suspense>;
}
