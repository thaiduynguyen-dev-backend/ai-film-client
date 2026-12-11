"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUp, Bot, Check, Download, FileText, Loader2, OctagonX, Play, TriangleAlert, UserRound, Wallet } from "lucide-react";
import { Badge } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { downloadText } from "@/lib/download";
import { STAGES, patchChat, sendMessage, useChat, useChatModels, type Chat, type ChatMessage, type StageKey, type StageStatus } from "@/lib/chats";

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

function Bubble({ m, last, answered, onPick }: { m: ChatMessage; last: boolean; answered: boolean; onPick: (t: string) => void }) {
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
  const pct = Math.min(100, (chat.spent / Math.max(0.01, chat.budget)) * 100);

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
                    {st.status === "done" ? <Check size={13} /> : st.status === "running" ? <Loader2 size={13} className="animate-spin" /> : i + 1}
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
                      {st.status === "waiting" && (
                        <button onClick={() => approve(s.key)} className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-[12px] font-semibold text-accent-ink transition hover:brightness-110"><Check size={12} /> Duyệt</button>
                      )}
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
    if (!t || typing || chat.paused) return;
    setText("");
    setTyping(true);
    try {
      await sendMessage(chat.id, t);
    } catch (e) {
      setText(t);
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
            {chat.messages.map((m) => <Bubble key={m.id} m={m} last={m.id === lastAgent?.id} answered={answered || typing} onPick={(t) => void send(t)} />)}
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
            <div className="flex items-end gap-2 rounded-[20px] border border-line-strong bg-surface p-2 pl-4 transition focus-within:border-accent/60">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(text); } }}
                rows={1}
                disabled={chat.paused}
                placeholder={chat.paused ? "Đã dừng khẩn cấp. Bấm Tiếp tục ở khung Chi tiêu để chat tiếp." : "Trả lời Agent hoặc nhắn thêm yêu cầu… (Enter gửi, Shift+Enter xuống dòng)"}
                className="max-h-[160px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[14.5px] leading-relaxed outline-none placeholder:text-subtle disabled:opacity-60"
              />
              <button type="submit" disabled={!text.trim() || typing || chat.paused} aria-label="Gửi" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[image:var(--grad)] text-accent-ink transition enabled:hover:brightness-110 disabled:opacity-40"><ArrowUp size={19} strokeWidth={2.4} /></button>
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
