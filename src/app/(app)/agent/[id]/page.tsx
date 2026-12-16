"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUp, Bot, Check, Download, ExternalLink, FileText, FolderInput, Loader2, OctagonX, Play, Sparkles, TriangleAlert, Undo2, UserRound, Wallet } from "lucide-react";
import { Badge } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { downloadText } from "@/lib/download";
import { NO_SKILL, importScript, useImportedScript, type ImportedPrompt } from "@/lib/scriptImport";
import { getClipRun, startClipRun, type ClipRun } from "@/lib/clipWriter";
import { useWorkspace } from "@/lib/workspace";
import AttachScript, { AttachChips } from "@/components/AttachScript";
import { STAGES, patchChat, sendMessage, type Attach, useChat, useChatModels, type Chat, type ChatMessage, type StageKey, type StageStatus } from "@/lib/chats";

const usd = (n: number) => `$${n.toFixed(n < 0.1 ? 3 : 2)}`.replace(".", ",");

const STATUS: Record<StageStatus, { label: string; tone: "idle" | "warn" | "ok" | "info" }> = {
  todo: { label: "Chưa tới lượt", tone: "idle" },
  running: { label: "Đang làm", tone: "info" },
  waiting: { label: "Chờ bạn duyệt", tone: "warn" },
  done: { label: "Đã duyệt", tone: "ok" },
};

/** Công tắc bật tắt. */
function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? "bg-accent" : "bg-surface-3 ring-1 ring-line-strong"}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
    </button>
  );
}

const NEW_PROJECT = "__new";

/** Bước dự án + nhập: chọn dự án có sẵn hoặc tạo dự án mới (tên theo cuộc chat), nhập file kịch bản vào đó, đánh dấu khâu Kịch bản xong và sang màn Tài sản. */
function ImportBar({ chat, name, content }: { chat: Chat; name: string; content: string }) {
  const toast = useToast();
  const { projects, project, select, create } = useWorkspace();
  const { save } = useImportedScript();
  const [target, setTarget] = useState(NEW_PROJECT);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ id: string; d: Awaited<ReturnType<typeof importScript>> } | null>(null);

  // Chọn hoặc tạo dự án xong thì workspace mới đổi sang dự án đó; chỉ lưu kịch bản khi dự án đang chọn đã đúng
  useEffect(() => {
    if (!pending || project.id !== pending.id) return;
    const { d } = pending;
    const t = setTimeout(() => {
      save(d, name);
      toast({ title: `Đã nhập tập ${d.tap} vào «${project.name}»`, desc: `${d.beats.length} cảnh · ${d.assets.length} tài sản · ${d.clips.length} clip. Agent đang viết prompt cho các clip.`, tone: "success" });
      const stages = { ...chat.stages, script: { ...chat.stages.script, status: "done" as StageStatus }, clips: { ...chat.stages.clips, status: chat.stages.clips.status === "todo" ? ("running" as StageStatus) : chat.stages.clips.status } };
      void patchChat(chat.id, { stages }).catch(() => undefined);
      setPending(null);
      setBusy(false);
    }, 0);
    return () => clearTimeout(t);
  }, [pending, project.id, project.name, save, name, toast, chat.id, chat.stages]);

  const go = async () => {
    setBusy(true);
    try {
      const d = await importScript({ kind: "kbtap", file: new File([content], name, { type: "text/markdown" }), skill: NO_SKILL });
      let id = target;
      if (target === NEW_PROJECT) {
        const base = chat.title.replace(/\s+/g, " ").trim().slice(0, 40) || `Phim tập ${d.tap}`;
        let nm = base, n = 2;
        while (projects.some((p) => p.name === nm)) nm = `${base} ${n++}`;
        id = create({ name: nm, ratio: chat.ratio, episodeCount: Math.max(1, d.tap) }).id;
      } else {
        select(target);
      }
      setPending({ id, d });
    } catch (e) {
      toast({ title: "Chưa nhập được", desc: (e as Error).message, tone: "error" });
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ok/30 bg-ok/5 px-3.5 py-2.5 text-[13px]">
      <FolderInput size={15} className="text-ok" />
      <span className="font-medium">Dự án nhận kịch bản:</span>
      <select value={target} onChange={(e) => setTarget(e.target.value)} disabled={busy} aria-label="Dự án nhận kịch bản" className="h-8 max-w-[240px] rounded-lg border border-line-strong bg-surface px-2 text-[12.5px] text-fg">
        <option value={NEW_PROJECT}>+ Tạo dự án mới (theo tên chat)</option>
        {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <button type="button" disabled={busy} onClick={() => void go()} title={target === NEW_PROJECT ? "Tạo dự án mới rồi nhập kịch bản vào đó" : "Nhập vào dự án đã chọn. Tập trùng sẽ bị ghi đè"} className="inline-flex items-center gap-1.5 rounded-lg bg-ok px-3 py-1.5 text-[12.5px] font-semibold text-white transition hover:brightness-110 disabled:opacity-60">
        {busy ? <Loader2 size={13} className="animate-spin" /> : <FolderInput size={13} />} {target === NEW_PROJECT ? "Tạo dự án và nhập" : "Nhập vào dự án"}
      </button>
    </div>
  );
}

function Bubble({ m, chat, last, answered, onPick }: { m: ChatMessage; chat: Chat; last: boolean; answered: boolean; onPick: (t: string) => void }) {
  const mine = m.role === "user";
  return (
    <div className={`flex gap-3 ${mine ? "flex-row-reverse" : ""}`}>
      <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${mine ? "bg-surface-3 text-muted" : "bg-accent/15 text-accent"}`}>{mine ? <UserRound size={16} /> : <Bot size={17} />}</span>
      <div className={`min-w-0 max-w-[88%] space-y-2.5 ${mine ? "items-end" : ""}`}>
        <div className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[14.5px] leading-relaxed ${mine ? "rounded-tr-md bg-accent text-accent-ink" : "rounded-tl-md border border-line bg-surface"}`}>{m.text}</div>
        {!mine && m.model && (
          <p className="px-1 text-[11px] text-subtle">
            {m.model.replace(/^anthropic:/, "")}{m.inTok || m.outTok ? ` · ${(m.inTok ?? 0).toLocaleString("en-US")} vào, ${(m.outTok ?? 0).toLocaleString("en-US")} ra` : ""}{typeof m.usd === "number" ? ` · ${usd(m.usd)}` : ""}
          </p>
        )}
        {m.files?.map((f) => (
          <details key={f.name} className="group rounded-xl border border-accent/30 bg-accent/5">
            <summary className="flex cursor-pointer list-none items-center gap-2.5 px-3.5 py-2.5 text-[13.5px]">
              <FileText size={16} className="text-accent" />
              <span className="min-w-0 flex-1"><b className="block truncate font-semibold">{f.name}</b><span className="text-[11.5px] text-muted">{Math.max(1, Math.round(f.content.length / 1024))} KB · {f.content.split("\n").length} dòng · bấm để xem</span></span>
              <button type="button" onClick={(e) => { e.preventDefault(); downloadText(f.content, f.name); }} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1 text-[12px] font-semibold text-accent-ink transition hover:brightness-110"><Download size={13} /> Tải về</button>
            </summary>
            <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap border-t border-accent/20 px-3.5 py-3 font-mono text-[12.5px] leading-relaxed">{f.content}</pre>
          </details>
        ))}
        {m.files?.map((f) => <ImportBar key={`imp-${f.name}`} chat={chat} name={f.name} content={f.content} />)}
        {m.premises && (
          <div className="grid gap-2.5 sm:grid-cols-3">
            {m.premises.map((p) => (
              <button key={p.title} disabled={!last || answered} onClick={() => onPick(p.title)} className="rounded-xl border border-line bg-surface-2/60 p-3 text-left transition enabled:hover:border-accent/60 enabled:hover:bg-surface-2 disabled:opacity-60">
                <b className="block text-[13.5px] font-semibold">{p.title}</b>
                <span className="mt-1 block text-[12.5px] leading-snug text-muted">{p.hook}</span>
              </button>
            ))}
          </div>
        )}
        {m.chips && (
          <div className="flex flex-wrap gap-2">
            {m.chips.map((c) => (
              <button key={c} disabled={!last || answered} onClick={() => onPick(c)} className="rounded-full border border-line-strong bg-surface-2/60 px-3.5 py-1.5 text-[13px] transition enabled:hover:border-accent/60 enabled:hover:text-fg disabled:opacity-50">{c}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Màn của công cụ làm từng khâu (khâu sau Kịch bản chưa do Agent chạy, làm ở các màn này) */
const STAGE_HREF: Record<StageKey, { href: string; label: string }> = {
  script: { href: "/prepare/script", label: "Màn Kịch bản" },
  clips: { href: "/canvas", label: "Canvas (tài sản, ảnh, prompt, video)" },
  export: { href: "/assemble", label: "Màn Ghép và xuất" },
};

/**
 * Khâu Prompt clip do Agent làm: viết prompt cho từng clip theo mẫu vàng, chạy bộ kiểm của skill, thấy lỗi thì tự sửa (vài vòng).
 * Ghi vào kịch bản của dự án đang chọn. Chỉ chạy khi bạn bấm nút, và không bao giờ tự duyệt: viết xong thì chờ bạn xem rồi bấm Duyệt.
 * Chỉ tốn tiền Claude, không gửi video.
 */
function ClipAgent({ chat, onDone }: { chat: Chat; onDone: () => void }) {
  const toast = useToast();
  const { stored, setPrompts } = useImportedScript();
  const [run, setRun] = useState<ClipRun | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const data = stored?.data;
  const have = new Set((data?.prompts ?? []).filter((p) => p.prompt).map((p) => p.clip));
  const todo = data ? data.clips.filter((c) => !have.has(c.clip)) : [];

  const start = async () => {
    if (!data || busy) return;
    setBusy(true);
    setErr("");
    try {
      const clips = data.clips.filter((c) => !have.has(c.clip)).map((c) => ({
        clip: c.clip, seconds: Math.max(4, Math.min(15, Math.round(c.seconds))), shots: c.shots,
        beats: data.beats.filter((b) => c.beats.includes(b.id)).map((b) => ({ text: b.text, dialogs: b.dialogs.map((d) => ({ speaker: d.speaker, quote: d.quote })) })),
      }));
      const plans = new Map((data.imagePlans ?? []).map((p) => [p.name, p.prompt]));
      toast({ title: `Agent bắt đầu viết prompt cho ${clips.length} clip`, desc: "Theo dõi ở khung Tiến độ, xong sẽ báo ngay.", tone: "info" });
      setRun(await startClipRun({
        ratio: chat.ratio, clips,
        assets: data.assets.map((a) => ({ name: a.name, type: a.type, desc: plans.get(a.name) })),
        voices: (data.voicePlans ?? []).map((v) => ({ name: v.name, who: v.who })),
      }));
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  // Khâu đang chạy mà clip chưa có prompt thì Agent tự bắt đầu viết (chỉ viết, không duyệt, không gửi video). Mỗi dự án chỉ tự chạy một lần, lỗi thì bấm nút để thử lại.
  const autoKey = useRef("");
  const clipsRunning = chat.stages.clips.status === "running";
  const pid = stored?.data ? `${chat.id}:${stored.data.tap}:${stored.data.clips.length}` : "";
  useEffect(() => {
    if (!clipsRunning || !pid || run || busy || !todo.length || autoKey.current === pid) return;
    autoKey.current = pid;
    void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clipsRunning, pid, run, busy, todo.length]);

  const runId = run?.id;
  const running = run?.status === "running";
  useEffect(() => {
    if (!runId || !running) return;
    const t = setInterval(() => {
      getClipRun(runId).then((r) => {
        setRun(r);
        if (r.status !== "running") setBusy(false);
      }).catch((e: Error) => { setErr(e.message); setBusy(false); });
    }, 3000);
    return () => clearInterval(t);
  }, [runId, running]);

  // Chạy xong: ghi prompt vào kịch bản
  const doneId = run?.status !== "running" ? run?.id : undefined;
  useEffect(() => {
    if (!doneId || !run) return;
    const ps: ImportedPrompt[] = run.clips.filter((c) => c.prompt).map((c) => {
      const job = data?.clips.find((x) => x.clip === c.clip);
      return {
        clip: c.clip, scene: "", seconds: job?.seconds ?? 0, shotCount: job?.shots ?? 0, refs: c.refs, audio: c.audio, firstFrame: "", shots: [],
        prompt: c.prompt, chars: c.prompt.length, blocks: c.blocks, dialogue: "", startState: "", endState: "", review: "Agent tự viết và tự kiểm",
        warning: c.issues.map((i) => `${i.code} ${i.msg}`).join("; "), risk: "", rule: "",
      };
    });
    if (ps.length) setPrompts(ps);
    const all = run.status === "done" && run.clips.every((c) => c.state === "pass");
    toast(run.status === "failed"
      ? { title: "Agent dừng giữa chừng", desc: run.error ?? "", tone: "error" }
      : { title: all ? `Đã viết và kiểm đạt ${run.clips.length} prompt` : `Đã viết ${ps.length} prompt, ${run.clips.filter((c) => c.state === "fail").length} clip còn lỗi`, desc: run.costUsd ? `Chi phí Claude ${usd(run.costUsd)}` : undefined, tone: all ? "success" : "warn" });
    onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneId]);

  const doneN = run ? run.clips.filter((c) => c.state === "pass" || c.state === "fail").length : 0;
  const banner = run?.status === "running" && (
    <div className="fixed bottom-5 right-5 z-50 flex w-[320px] items-start gap-3 rounded-2xl border border-accent/50 bg-surface-2 p-3.5 shadow-2xl ring-1 ring-accent/20">
      <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin text-accent" />
      <div className="min-w-0 flex-1">
        <b className="text-[13px] font-semibold">Agent đang viết prompt clip</b>
        <p className="mt-0.5 text-[12px] text-muted">Xong {doneN}/{run.clips.length} clip. Viết, tự kiểm rồi tự sửa nên mỗi clip mất vài chục giây. Bạn có thể ở lại trang này, xong sẽ báo.</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.max(6, (doneN / Math.max(1, run.clips.length)) * 100)}%` }} /></div>
      </div>
    </div>
  );
  if (!data) return <p className="mt-1.5 text-[11.5px] text-subtle">Nhập kịch bản vào dự án trước, rồi Agent mới viết được prompt.</p>;
  return (
    <div className="mt-2 space-y-2">
      {banner}
      {!run && !todo.length && <p className="text-[11.5px] text-ok">Mọi clip của tập này đã có prompt.</p>}
      {!run && todo.length > 0 && (
        <button onClick={() => void start()} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1 text-[12px] font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-60">
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} Agent viết và kiểm {todo.length} clip
        </button>
      )}
      {err && <p className="text-[11.5px] text-err">{err}</p>}
      {run && (
        <div className="space-y-1">
          {run.clips.map((c) => (
            <div key={c.clip} className="flex items-start gap-2 text-[11.5px]">
              <span className="w-[52px] shrink-0 font-mono text-muted">{c.clip}</span>
              {c.state === "writing" ? <span className="flex items-center gap-1 text-accent"><Loader2 size={11} className="animate-spin" /> đang viết{c.rounds ? `, vòng ${c.rounds + 1}` : ""}</span>
                : c.state === "wait" ? <span className="text-subtle">chờ tới lượt</span>
                : c.state === "pass" ? <span className="text-ok">đạt{c.rounds > 1 ? `, sửa ${c.rounds - 1} lần` : ", viết một lần"}</span>
                : <span className="text-err" title={c.issues.map((i) => `${i.code} ${i.msg}`).join("\n")}>còn {c.issues.length} lỗi: {c.issues.slice(0, 2).map((i) => i.code).join(", ")}</span>}
            </div>
          ))}
          {run.status === "done" && <p className="text-[11.5px] text-muted">Mở Canvas để xem prompt. Clip còn lỗi vẫn được lưu kèm cảnh báo.{run.costUsd ? ` Chi phí ${usd(run.costUsd)}.` : ""}</p>}
          {run.status === "failed" && <p className="text-[11.5px] text-err">{run.error}</p>}
          {run.status !== "running" && todo.length > 0 && (
            <button onClick={() => setRun(null)} className="text-[11.5px] text-accent hover:underline">Viết lại các clip chưa có prompt</button>
          )}
        </div>
      )}
    </div>
  );
}

function StagePanel({ chat }: { chat: Chat }) {
  const toast = useToast();
  const save = (p: Parameters<typeof patchChat>[1]) => { patchChat(chat.id, p).catch((e: Error) => toast({ title: "Chưa lưu được", desc: e.message, tone: "error" })); };
  const set = (key: StageKey, p: Partial<Chat["stages"][StageKey]>) => save({ stages: { ...chat.stages, [key]: { ...chat.stages[key], ...p } } });
  // Duyệt khâu: khâu này xong, khâu kế tiếp chuyển sang đang làm (các khâu sau Kịch bản chưa chạy thật)
  const approve = (key: StageKey) => {
    const i = STAGES.findIndex((s) => s.key === key);
    const next = STAGES[i + 1];
    const stages = { ...chat.stages, [key]: { ...chat.stages[key], status: "done" as StageStatus } };
    if (next) stages[next.key] = { ...stages[next.key], status: "running" };
    save({ stages });
  };
  // Mở lại một khâu đã duyệt (chưa ổn thì làm lại): khâu đó về "Đang làm", các khâu sau về "Chưa tới lượt" vì chúng dựa trên kết quả khâu này
  const reopen = (key: StageKey) => {
    const i = STAGES.findIndex((s) => s.key === key);
    const stages = { ...chat.stages };
    STAGES.forEach((x, k) => {
      if (k === i) stages[x.key] = { ...stages[x.key], status: "running" as StageStatus };
      else if (k > i) stages[x.key] = { ...stages[x.key], status: "todo" as StageStatus };
    });
    save({ stages });
  };
  // Agent viết xong khâu Prompt clip: không tự duyệt. Khâu chuyển sang "Chờ bạn duyệt", bạn xem prompt ở Canvas rồi bấm Duyệt (hoặc sửa, viết lại)
  const clipsDone = () => {
    if (chat.stages.clips.status !== "done") save({ stages: { ...chat.stages, clips: { ...chat.stages.clips, status: "waiting" } } });
  };
  const pct = Math.min(100, (chat.spent / Math.max(0.01, chat.budget)) * 100);

  // Khâu Ghép và xuất: đã có bản xuất của tập đang chọn thì tự đánh dấu xong (kiểm khi mở trang, khi quay lại tab và mỗi 20 giây)
  const { project: wsProject, episode: wsEpisode } = useWorkspace();
  const exportStatus = chat.stages.export.status;
  const clipsStatus = chat.stages.clips.status;
  useEffect(() => {
    if (exportStatus === "done" || clipsStatus === "todo" || !wsProject.id) return;
    let alive = true;
    const check = () => {
      fetch(`/api/ark/exports?project=${encodeURIComponent(wsProject.id)}&episode=${encodeURIComponent(wsEpisode)}`)
        .then((r) => (r.ok ? r.json() : []))
        .then((d: unknown) => {
          if (!alive || !Array.isArray(d) || !d.length) return;
          alive = false;
          const stages = { ...chat.stages, export: { ...chat.stages.export, status: "done" as StageStatus } };
          if (chat.stages.clips.status !== "done") stages.clips = { ...chat.stages.clips, status: "done" };
          patchChat(chat.id, { stages }).catch(() => undefined);
          toast({ title: "Đã có bản xuất", desc: `Tập ${wsEpisode} của «${wsProject.name}» đã xuất. Khâu Ghép và xuất được đánh dấu xong.`, tone: "success" });
        })
        .catch(() => undefined);
    };
    check();
    const t = setInterval(check, 20000);
    window.addEventListener("focus", check);
    return () => { alive = false; clearInterval(t); window.removeEventListener("focus", check); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exportStatus, clipsStatus, wsProject.id, wsEpisode, chat.id]);

  return (
    <aside className="space-y-4">
      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Tiến độ</h2>
          <span className="text-[11.5px] text-subtle">Bật Tự động để Agent chạy tiếp khâu sau</span>
        </div>
        <ol className="space-y-1">
          {STAGES.map((s, i) => {
            const st = chat.stages[s.key];
            const stat = STATUS[st.status];
            const live = st.status === "waiting" || st.status === "running";
            return (
              <li key={s.key} className={`rounded-xl border px-3 py-2.5 transition ${live ? "border-accent/40 bg-accent/5" : "border-transparent"}`}>
                <div className="flex items-start gap-2.5">
                  <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11.5px] font-semibold ${st.status === "done" ? "bg-ok/20 text-ok" : live ? "bg-accent text-accent-ink" : "bg-surface-3 text-subtle"}`}>
                    {st.status === "done" ? <Check size={13} /> : st.status === "running" && i === 0 ? <Loader2 size={13} className="animate-spin" /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="text-[13.5px] font-semibold">{s.label}</b>
                      <Badge tone={stat.tone}>{stat.label}</Badge>
                      {s.costly && <span className="inline-flex items-center gap-1 text-[11px] text-warn"><Wallet size={11} /> Tốn tiền thật</span>}
                    </div>
                    <p className="mt-0.5 text-[12px] leading-snug text-muted">{s.desc}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <label className="flex items-center gap-2 text-[12px] text-muted">
                        <Switch on={st.auto} onChange={(v) => set(s.key, { auto: v })} label={`Tự động khâu ${s.label}`} />
                        {st.auto ? "Tự động" : "Chờ tôi duyệt"}
                      </label>
                      {st.status === "done" && (
                        <button onClick={() => reopen(s.key)} title="Chưa ổn thì mở lại khâu này để làm lại. Các khâu sau sẽ về Chưa tới lượt." className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-semibold text-muted ring-1 ring-line-strong transition hover:text-fg hover:ring-accent"><Undo2 size={12} /> Mở lại</button>
                      )}
                      {st.status !== "waiting" && st.status !== "done" && i > 0 && (
                        <button onClick={() => approve(s.key)} title="Không làm khâu này trong chat (ví dụ ảnh đã có sẵn): đánh dấu xong và sang khâu sau" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[12px] font-semibold text-muted ring-1 ring-line-strong transition hover:text-fg hover:ring-accent"><Check size={12} /> Xong, bỏ qua</button>
                      )}
                      {st.status === "waiting" && (
                        <button onClick={() => approve(s.key)} className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-[12px] font-semibold text-accent-ink transition hover:brightness-110"><Check size={12} /> Duyệt</button>
                      )}
                      <Link href={STAGE_HREF[s.key].href} className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline"><ExternalLink size={12} /> {STAGE_HREF[s.key].label}</Link>
                      {s.key === "clips" && st.status !== "done" && st.status !== "todo" && <div className="w-full"><ClipAgent chat={chat} onDone={clipsDone} /></div>}
                      {st.status === "running" && i === 0 && <span className="text-[11.5px] text-subtle">Đang hỏi đáp với bạn</span>}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold">Chi tiêu</h2>
          <button onClick={() => save({ paused: !chat.paused })} className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold ring-1 transition ${chat.paused ? "bg-ok/15 text-ok ring-ok/30 hover:bg-ok/25" : "bg-err/10 text-err ring-err/30 hover:bg-err/20"}`}>
            {chat.paused ? <><Play size={12} /> Tiếp tục</> : <><OctagonX size={12} /> Dừng khẩn cấp</>}
          </button>
        </div>
        <div className="flex items-baseline justify-between text-[13px]">
          <span className="text-muted">Đã chi cuộc chat này</span>
          <b className="tabular-nums">{usd(chat.spent)} <span className="font-normal text-subtle">/ {usd(chat.budget)}</span></b>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3"><div className={`h-full rounded-full ${pct > 85 ? "bg-err" : "bg-accent"}`} style={{ width: `${pct}%` }} /></div>
        <label className="mt-3 flex items-center justify-between gap-3 text-[12.5px] text-muted">Trần cuộc chat (USD)
          <input type="number" min={0} step={0.5} value={chat.budget} onChange={(e) => save({ budget: Math.max(0, Number(e.target.value) || 0) })} className="h-8 w-[84px] rounded-lg border border-line-strong bg-surface px-2 text-right font-mono text-[13px] text-fg outline-none focus:border-accent" />
        </label>
        <p className="mt-2 text-[11.5px] leading-snug text-subtle">Chạm trần thì Agent dừng hẳn và chờ bạn tăng trần. Chỉ tính tiền chat (Claude); ảnh và clip sẽ tính khi các khâu đó được nối.</p>
      </section>
    </aside>
  );
}

const usd2 = (n: number) => `$${n < 1 ? n.toFixed(2) : n.toFixed(0)}`.replace(".", ",");

/** Chế độ của cuộc chat: Thử (mô phỏng, không tốn tiền) hoặc Thật (gọi model Claude, tính tiền), kèm chọn model. */
function ModeBox({ chat }: { chat: Chat }) {
  const toast = useToast();
  const { models, skills, model: def, loaded } = useChatModels();
  const real = !!chat.model;
  const save = (model: string) => { patchChat(chat.id, { model }).catch((e: Error) => toast({ title: "Chưa đổi được", desc: e.message, tone: "error" })); };
  const canReal = models.length > 0;
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Chế độ và model">
      <div role="group" aria-label="Thử hoặc thật" className="inline-flex rounded-lg border border-line-strong bg-surface-2 p-0.5 text-[12.5px] font-medium">
        <button onClick={() => save("")} aria-pressed={!real} title="Trả lời có sẵn để thử luồng, không gọi model, không tốn tiền" className={`rounded-md px-3 py-1 transition ${!real ? "bg-warn/15 text-warn shadow-sm" : "text-muted hover:text-fg"}`}>Thử <span className="font-normal opacity-80">· miễn phí</span></button>
        <button onClick={() => { if (def) save(chat.model || def); }} disabled={!canReal} aria-pressed={real} title={canReal ? "Gọi model Claude thật, tính tiền theo token" : loaded ? "Server chưa có ANTHROPIC_API_KEY nên chỉ chạy thử được" : "Đang kiểm tra model"} className={`rounded-md px-3 py-1 transition disabled:cursor-not-allowed disabled:opacity-40 ${real ? "bg-ok/15 text-ok shadow-sm" : "text-muted hover:text-fg"}`}>Thật <span className="font-normal opacity-80">· tốn tiền</span></button>
      </div>
      <select value={chat.skill} onChange={(e) => patchChat(chat.id, { skill: e.target.value }).catch((er: Error) => toast({ title: "Chưa đổi được skill", desc: er.message, tone: "error" }))} aria-label="Skill" title="Skill là bộ quy tắc Agent phải theo. Không dùng skill thì Agent làm tự do theo yêu cầu của bạn (và đỡ tốn token nạp quy tắc)." className="h-8 max-w-[210px] rounded-lg border border-line-strong bg-surface px-2 text-[12.5px] text-fg">
        {skills.map((k) => <option key={k.id} value={k.id}>Skill: {k.label}</option>)}
        {chat.skill && !skills.some((k) => k.id === chat.skill) && <option value={chat.skill}>Skill: {chat.skill}</option>}
        <option value="">Không dùng skill</option>
      </select>
      {real && (
        <select value={chat.model} onChange={(e) => save(e.target.value)} aria-label="Model trả lời" className="h-8 max-w-[230px] rounded-lg border border-line-strong bg-surface px-2 text-[12.5px] text-fg">
          {!models.some((m) => m.id === chat.model) && <option value={chat.model}>{chat.model.replace(/^anthropic:/, "")}</option>}
          {models.map((m) => <option key={m.id} value={m.id}>{m.label} · {usd2(m.priceIn)}/{usd2(m.priceOut)} mỗi triệu</option>)}
        </select>
      )}
    </div>
  );
}

export default function AgentChat() {
  const { id } = useParams<{ id: string }>();
  const { chat, loading } = useChat(id);
  const toast = useToast();
  const [text, setText] = useState("");
  const [files, setFiles] = useState<Attach[]>([]);
  const [typing, setTyping] = useState(false);
  const [tab, setTab] = useState<"chat" | "stages">("chat");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [chat?.messages.length, typing]);

  if (!chat && loading) return <div className="mx-auto max-w-[560px] px-6 py-24 text-center text-[13px] text-muted"><Loader2 size={18} className="mx-auto mb-2 animate-spin" />Đang tải cuộc chat…</div>;
  if (!chat) {
    return (
      <div className="mx-auto max-w-[560px] px-6 py-24 text-center">
        <p className="text-[15px] font-medium">Không thấy cuộc chat này</p>
        <p className="mt-1 text-[13px] text-muted">Có thể cuộc chat đã bị xóa, hoặc thuộc tài khoản khác.</p>
        <Link href="/agent" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-[13px] font-semibold text-accent-ink"><ArrowLeft size={14} /> Về danh sách Agent</Link>
      </div>
    );
  }

  const lastAgent = [...chat.messages].reverse().find((m) => m.role === "agent");
  const answered = chat.messages[chat.messages.length - 1]?.role === "user";

  const send = async (raw: string) => {
    const t = raw.trim();
    const fs = files;
    if ((!t && !fs.length) || typing || chat.paused) return;
    setText("");
    setFiles([]);
    setTyping(true);
    try {
      await sendMessage(chat.id, t, fs);
    } catch (e) {
      setText(t);
      setFiles(fs);
      toast({ title: "Agent chưa trả lời được", desc: (e as Error).message, tone: "error" });
    } finally {
      setTyping(false);
    }
  };
  const mock = !chat.model;

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1240px] flex-col px-4 pb-4 pt-4 sm:px-8 sm:pt-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link href="/agent" aria-label="Về danh sách Agent" className="grid h-9 w-9 place-items-center rounded-xl border border-line text-muted transition hover:border-line-strong hover:text-fg"><ArrowLeft size={16} /></Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[18px] font-semibold tracking-tight sm:text-[20px]">{chat.title}</h1>
          <p className="text-[12px] text-subtle">Khung {chat.ratio} · {chat.messages.length} tin nhắn · {chat.model ? chat.model.replace(/^anthropic:/, "") : "mô phỏng"} · {usd(chat.spent)}</p>
        </div>
        {chat.paused && <Badge tone="err">Đã dừng khẩn cấp</Badge>}
        <ModeBox chat={chat} />
      </div>

      {mock && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-warn/30 bg-warn/5 px-3.5 py-2.5 text-[12.5px] text-muted">
          <TriangleAlert size={15} className="mt-0.5 shrink-0 text-warn" />
          <span><b className="font-semibold text-fg">Đang ở chế độ Thử.</b> Câu trả lời là kịch bản có sẵn, không gọi model và không tốn tiền. Bấm Thật ở trên để chat với Claude.</span>
        </div>
      )}
      <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-[12.5px] text-muted">
        <TriangleAlert size={15} className="mt-0.5 shrink-0 text-subtle" />
        <span>Hiện chỉ khâu <b className="font-semibold text-fg">Kịch bản</b> (hỏi đáp, premise) chạy thật. Các khâu Tài sản, Ảnh, Clip, Video, Xuất chưa nối: công tắc Tự động và nút Duyệt mới chỉ lưu trạng thái.</span>
      </div>

      {/* Màn hẹp: chuyển qua lại giữa chat và tiến độ */}
      <div className="mt-3 flex gap-1 rounded-full bg-surface-2 p-1 lg:hidden" role="tablist">
        {([["chat", "Trò chuyện"], ["stages", "Tiến độ"]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex-1 rounded-full py-1.5 text-[13px] transition ${tab === k ? "bg-surface-3 font-medium text-fg" : "text-muted"}`}>{l}</button>
        ))}
      </div>

      <div className="mt-4 grid flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={`${tab === "chat" ? "flex" : "hidden"} min-h-[420px] min-w-0 flex-col lg:flex`}>
          <div className="flex-1 space-y-5 pb-4">
            {chat.messages.map((m) => <Bubble key={m.id} m={m} chat={chat} last={m.id === lastAgent?.id} answered={answered || typing} onPick={(t) => void send(t)} />)}
            {typing && (
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-accent/15 text-accent"><Bot size={17} /></span>
                <span className="inline-flex items-center gap-1 rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3" aria-label="Agent đang soạn">
                  {[0, 1, 2].map((i) => <i key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 0.15}s` }} />)}
                </span>
              </div>
            )}
            <div ref={end} style={{ scrollMarginBottom: 130 }} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="sticky bottom-0 -mx-1 bg-[linear-gradient(to_top,var(--bg)_70%,transparent)] px-1 pb-1 pt-4">
            <div className="rounded-[20px] border border-line-strong bg-surface p-2 pl-4 transition focus-within:border-accent/60">
            <AttachChips files={files} onChange={setFiles} />
            <div className="flex items-end gap-2">
              <AttachScript files={files} onChange={setFiles} disabled={chat.paused || typing} />
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }}
                rows={1}
                disabled={chat.paused}
                placeholder={chat.paused ? "Đã dừng khẩn cấp. Bấm Tiếp tục ở khung Chi tiêu để chat tiếp." : "Trả lời Agent, nhắn thêm yêu cầu hoặc đính kèm file kịch bản… (Enter gửi, Shift+Enter xuống dòng)"}
                className="max-h-[160px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[14.5px] leading-relaxed outline-none placeholder:text-subtle disabled:opacity-60"
              />
              <button type="submit" disabled={(!text.trim() && !files.length) || typing || chat.paused} aria-label="Gửi" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[image:var(--grad)] text-accent-ink transition enabled:hover:brightness-110 disabled:opacity-40"><ArrowUp size={19} strokeWidth={2.4} /></button>
            </div>
            </div>
          </form>
        </section>

        <div className={`${tab === "stages" ? "block" : "hidden"} min-w-0 lg:block`}>
          <div className="lg:sticky lg:top-16 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto lg:pr-1"><StagePanel chat={chat} /></div>
        </div>
      </div>
    </div>
  );
}
