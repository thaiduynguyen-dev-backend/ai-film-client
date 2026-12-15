"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, Bot, Calculator, Loader2, MessageSquare, Trash2, Zap } from "lucide-react";
import { Badge } from "@/components/ui";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import AttachScript, { AttachChips } from "@/components/AttachScript";
import { STAGES, createChat, type Attach, currentStage, removeChat, useChatModels, useChats, type Chat } from "@/lib/chats";

const usd = (n: number) => `$${n.toFixed(2)}`.replace(".", ",");
const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "Vừa xong";
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} giờ trước`;
  return `${Math.round(h / 24)} ngày trước`;
};

/** Tiến độ gọn: số khâu đã duyệt trên tổng. */
const doneCount = (c: Chat) => STAGES.filter((s) => c.stages[s.key].status === "done").length;

/** Trang Agent: danh sách các cuộc chat để mở lại, và ô bắt đầu cuộc chat mới. */
export default function AgentHome() {
  const router = useRouter();
  const { chats, loading, error } = useChats();
  const toast = useToast();
  const [starting, setStarting] = useState(false);
  const { models, skills, loaded } = useChatModels();
  const [skill, setSkill] = useState<string | undefined>(undefined);
  const [thu, setThu] = useState(false);
  const mock = thu || (loaded && models.length === 0);
  const ask = useConfirm();
  const [idea, setIdea] = useState("");
  const [files, setFiles] = useState<Attach[]>([]);
  const [ratio, setRatio] = useState<Chat["ratio"]>("9:16");

  const start = async () => {
    if ((!idea.trim() && !files.length) || starting) return;
    setStarting(true);
    try {
      router.push(`/agent/${await createChat(idea, ratio, { mock, skill: skill ?? "", files })}`);
    } catch (e) {
      toast({ title: "Chưa mở được cuộc chat", desc: (e as Error).message, tone: "error" });
      setStarting(false);
    }
  };
  const del = async (c: Chat) => {
    if (await ask({ title: `Xóa cuộc chat "${c.title}"?`, desc: "Xóa cả hội thoại và trạng thái các khâu. Số tiền đã chi vẫn còn trong sổ chi tiêu.", tone: "warn", confirmLabel: "Xóa" })) {
      try { await removeChat(c.id); } catch (e) { toast({ title: "Chưa xóa được", desc: (e as Error).message, tone: "error" }); }
    }
  };

  return (
    <div className="mx-auto w-full max-w-[980px] px-4 pb-16 pt-8 sm:px-8 sm:pt-12">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent/12 text-accent"><Bot size={22} /></span>
        <div className="min-w-0 flex-1">
          <h1 className="text-grad text-[24px] font-semibold tracking-[-0.02em] sm:text-[30px]">Agent</h1>
          <p className="text-[13.5px] text-muted">Trò chuyện với Agent để viết kịch bản, tạo ảnh, dựng clip và xuất phim. Mỗi khâu bạn chọn tự động hoặc tự duyệt.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/agent/quick" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium transition hover:bg-surface-2"><Zap size={14} /> Chạy nhanh (bản cũ)</Link>
          <Link href="/agent/cost" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-3 text-[13px] font-medium transition hover:bg-surface-2"><Calculator size={14} /> Chi phí và hạn mức</Link>
        </div>
      </div>

      <div className="mt-6 rounded-[22px] border border-line-strong bg-surface p-4 transition focus-within:border-accent/60 sm:p-5">
        <AttachChips files={files} onChange={setFiles} />
        <textarea
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void start(); } }}
          placeholder="Bắt đầu cuộc chat mới: gõ ý tưởng truyện, một câu hỏi, hoặc đính kèm file kịch bản để Agent review…"
          rows={3}
          className="block w-full resize-none bg-transparent px-1 text-[16px] leading-relaxed outline-none placeholder:text-subtle"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1" role="group" aria-label="Tỉ lệ khung hình">
            {(["9:16", "16:9"] as const).map((r) => (
              <button key={r} onClick={() => setRatio(r)} aria-pressed={ratio === r} className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${ratio === r ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>{r}</button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div role="group" aria-label="Thử hoặc thật" className="inline-flex rounded-full bg-surface-2 p-1 text-[12.5px] font-medium">
              <button onClick={() => setThu(true)} aria-pressed={mock} title="Trả lời có sẵn, không gọi model, không tốn tiền" className={`rounded-full px-3 py-1 transition ${mock ? "bg-warn/15 text-warn" : "text-muted hover:text-fg"}`}>Thử</button>
              <button onClick={() => setThu(false)} disabled={loaded && models.length === 0} aria-pressed={!mock} title={models.length ? "Gọi Claude thật, tính tiền theo token" : "Server chưa có ANTHROPIC_API_KEY"} className={`rounded-full px-3 py-1 transition disabled:cursor-not-allowed disabled:opacity-40 ${!mock ? "bg-ok/15 text-ok" : "text-muted hover:text-fg"}`}>Thật</button>
            </div>
            <AttachScript files={files} onChange={setFiles} disabled={starting} />
            <select value={skill ?? ""} onChange={(e) => setSkill(e.target.value)} aria-label="Skill" className="h-9 max-w-[200px] rounded-full border border-line-strong bg-surface-2 px-3 text-[12.5px] text-fg">
              <option value="">Tự do, không dùng skill</option>
              {skills.map((k) => <option key={k.id} value={k.id}>Skill: {k.label}</option>)}
            </select>
            <span className="hidden text-[12px] text-subtle sm:block">Ctrl + Enter để bắt đầu</span>
            <button onClick={() => void start()} disabled={(!idea.trim() && !files.length) || starting} className="inline-flex h-11 items-center gap-2 rounded-full bg-[image:var(--grad)] px-5 text-[14px] font-semibold text-accent-ink shadow-[0_10px_28px_-8px_var(--accent)] transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40">
              {starting ? <Loader2 size={18} className="animate-spin" /> : <ArrowUp size={18} strokeWidth={2.4} />} {starting ? "Agent đang đọc…" : "Bắt đầu"}
            </button>
          </div>
        </div>
      </div>

      <section className="mt-9">
        <h2 className="mb-3 text-[17px] font-semibold">Cuộc chat gần đây {chats.length > 0 && <span className="text-[13px] font-normal text-subtle">({chats.length})</span>}</h2>
        {loading ? (
          <p className="text-[13px] text-muted">Đang tải…</p>
        ) : error && chats.length === 0 ? (
          <p className="rounded-xl border border-err/30 bg-err/5 px-4 py-3 text-[13px] text-err">Không tải được danh sách: {error}</p>
        ) : chats.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line px-6 py-12 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-surface-2 text-subtle"><MessageSquare size={22} /></span>
            <p className="mt-3 text-[14px] text-muted">Chưa có cuộc chat nào. Gõ ý tưởng ở trên để bắt đầu, Agent sẽ hỏi vài câu rồi đề xuất hướng.</p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {chats.map((c) => {
              const cur = currentStage(c);
              const done = doneCount(c);
              return (
                <li key={c.id} className="group relative">
                  <Link href={`/agent/${c.id}`} className="block rounded-2xl border border-line bg-surface p-4 pr-12 transition hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[0_18px_40px_-24px_var(--accent)]">
                    <div className="truncate text-[15px] font-semibold">{c.title}</div>
                    <div className="mt-0.5 text-[12px] text-subtle">Khung {c.ratio} · {ago(c.updatedAt)} · {usd(c.spent)}</div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {cur ? <Badge tone={c.stages[cur.key].status === "waiting" ? "warn" : "info"}>{cur.label}{c.stages[cur.key].status === "waiting" ? ": chờ duyệt" : ""}</Badge> : <Badge tone="ok">Đã xong</Badge>}
                      <span className="text-[12px] text-muted">{done}/{STAGES.length} khâu</span>
                    </div>
                    <div className="mt-2.5 flex gap-1" aria-hidden>
                      {STAGES.map((s) => <i key={s.key} className={`h-1 flex-1 rounded-full ${c.stages[s.key].status === "done" ? "bg-ok" : c.stages[s.key].status === "todo" ? "bg-surface-3" : "bg-accent"}`} />)}
                    </div>
                  </Link>
                  <button onClick={() => void del(c)} aria-label={`Xóa cuộc chat ${c.title}`} title="Xóa" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-subtle opacity-0 transition hover:bg-surface-3 hover:text-err focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"><Trash2 size={15} /></button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
