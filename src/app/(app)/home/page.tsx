"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, Bot, ChevronRight, FileSpreadsheet, Images } from "lucide-react";
import { NewProjectCard, ProjectCard } from "@/components/ProjectCard";
import NewProjectDialog from "@/components/NewProjectDialog";
import EditProjectDialog from "@/components/EditProjectDialog";
import { useMe } from "@/lib/me";
import { createChat } from "@/lib/chats";
import { useToast } from "@/components/Toast";
import { markOpened, useOpened, useSortedProjects } from "@/lib/recent";
import { useWorkspace, type Project } from "@/lib/workspace";

const RATIOS: Project["ratio"][] = ["9:16", "16:9"];
/** Số dự án hiện sẵn ở trang chủ (cuộn xuống để xem hết); nhiều hơn thì có nút Xem thêm */
const HOME_MAX = 9;
/** Tên dự án gợi ý: dòng đầu của ý tưởng, tối đa 40 ký tự. */
const firstLine = (t: string) => t.trim().split(/\r?\n/)[0].slice(0, 40).trim();

/** Trang chủ kiểu Toonflow: gõ ý tưởng để mở ngay một dự án, và các dự án gần đây ngay bên dưới. */
export default function HomePage() {
  const router = useRouter();
  const { projects, select } = useWorkspace();
  const me = useMe();
  const opened = useOpened();
  const sorted = useSortedProjects(projects);
  const [idea, setIdea] = useState("");
  const [ratio, setRatio] = useState<Project["ratio"]>("9:16");
  const dialogKey = 0;
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const open = (p: Project, to = "/") => {
    markOpened(p.id);
    select(p.id);
    router.push(to);
  };

  // Gửi ý tưởng: tạo cuộc chat mới với Agent rồi mở thẳng cuộc chat đó (Agent mở đầu bằng câu hỏi khởi động).
  const [starting, setStarting] = useState(false);
  const toast = useToast();
  const start = async () => {
    if (!idea.trim() || starting) return;
    setStarting(true);
    try {
      router.push(`/agent/${await createChat(idea.slice(0, 1500), ratio)}`);
    } catch (e) {
      toast({ title: "Chưa mở được cuộc chat", desc: (e as Error).message, tone: "error" });
      setStarting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* nền chấm mờ ở góc phải, như Toonflow */}
      <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-[620px] w-[60%] opacity-60 [mask-image:radial-gradient(closest-side,black,transparent)]" style={{ backgroundImage: "radial-gradient(var(--line-strong) 1.3px, transparent 1.3px)", backgroundSize: "16px 16px" }} />

      {/* ánh sáng xanh mờ phía trên cho đỡ phẳng */}
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-160px] h-[460px] w-[900px] -translate-x-1/2 rounded-full opacity-[0.22] blur-[110px]" style={{ background: "radial-gradient(closest-side, var(--accent), transparent)" }} />
      <div className="relative mx-auto w-full max-w-[1120px] px-4 pb-16 pt-8 sm:px-8 sm:pt-16 lg:px-10 lg:pt-20">
        <div className="rise flex items-center gap-3 sm:gap-4">
          <Image src="/icon.svg" alt="" width={46} height={46} unoptimized priority className="float-logo" />
          <div>
            <h1 className="text-shimmer text-[26px] font-semibold sm:text-[38px] leading-tight tracking-[-0.02em]">{me ? `Chào ${(me.name ?? me.email).split(" ").slice(-1)[0]}, hôm nay làm gì?` : "Hôm nay làm gì?"}</h1>
            <p className="mt-0.5 text-[14px] text-muted">Gõ một ý tưởng để trò chuyện với Agent, hoặc mở dự án đang làm dở.</p>
          </div>
        </div>

        <div style={{ "--d": ".12s" } as React.CSSProperties} className="rise glow-box mt-8 rounded-[22px] border border-line-strong bg-surface p-4 sm:rounded-[26px] sm:p-5 shadow-[0_30px_80px_-40px_var(--accent)] transition focus-within:border-accent/70 focus-within:shadow-[0_30px_90px_-34px_var(--accent)]">
          <textarea
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void start(); } }}
            placeholder="Biến một ý tưởng truyện thành một đoạn phim ngắn…"
            rows={4}
            className="block w-full resize-none bg-transparent px-1 text-[16px] leading-relaxed sm:text-[17px] outline-none placeholder:text-subtle"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1" role="group" aria-label="Tỉ lệ khung hình">
              {RATIOS.map((r) => (
                <button key={r} onClick={() => setRatio(r)} aria-pressed={ratio === r} className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${ratio === r ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>{r}</button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-[12px] text-subtle sm:block">Ctrl + Enter để tiếp tục</span>
              <button onClick={() => void start()} disabled={!idea.trim() || starting} aria-label="Gửi ý tưởng cho agent" title="Bắt đầu cuộc chat với Agent" className="flex h-11 w-11 items-center justify-center rounded-full bg-[image:var(--grad)] text-accent-ink shadow-[0_10px_28px_-8px_var(--accent)] transition hover:brightness-110 active:scale-95 disabled:opacity-40 pulse-ring">
                <ArrowUp size={21} strokeWidth={2.4} />
              </button>
            </div>
          </div>
        </div>

        <div style={{ "--d": ".24s" } as React.CSSProperties} className="rise mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[12.5px] text-subtle">Thử:</span>
          {["Cô bé bán bánh trả lại chiếc ví cho ông lão", "Cô giúp việc phát hiện bí mật của gia tộc", "Người thừa kế bị coi thường trở về"].map((t) => (
            <button key={t} onClick={() => setIdea(t)} className="rounded-full border border-line bg-surface-2/60 px-3.5 py-1.5 text-[12.5px] text-muted transition hover:border-accent/50 hover:text-fg">{t}</button>
          ))}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { href: "/agent", icon: Bot, title: "Trò chuyện với Agent", desc: "Viết kịch bản, tạo ảnh, dựng clip, xuất phim" },
            { href: "/projects", icon: FileSpreadsheet, title: "Nhập kịch bản xlsx", desc: "Mở dự án rồi nhập ở bước Kịch bản" },
            { href: "/library", icon: Images, title: "Thư viện tài nguyên", desc: "Ảnh và giọng của mọi dự án" },
          ].map((c, i) => (
            <Link key={c.href} href={c.href} style={{ "--d": `${0.34 + i * 0.1}s` } as React.CSSProperties} className="rise lift group flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/50 hover:bg-surface-2">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/12 text-accent transition group-hover:bg-accent/20"><c.icon size={21} /></span>
              <span className="min-w-0"><span className="block text-[14.5px] font-semibold">{c.title}</span><span className="block truncate text-[12.5px] text-muted">{c.desc}</span></span>
            </Link>
          ))}
        </div>

        <section style={{ "--d": ".7s" } as React.CSSProperties} className="rise mt-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[20px] font-semibold">Dự án</h2>
            {sorted.length > HOME_MAX && <Link href="/projects" className="flex items-center gap-0.5 rounded-lg bg-accent/10 px-3 py-1.5 text-[13.5px] font-medium text-accent transition hover:bg-accent/20">Xem thêm {sorted.length - HOME_MAX} dự án <ChevronRight size={15} /></Link>}
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <NewProjectCard onClick={() => setCreating(true)} />
            {sorted.slice(0, HOME_MAX).map((p) => (
              <ProjectCard key={p.id} project={p} opened={opened[p.id]} onOpen={() => open(p)} onEdit={() => setEditing(p.id)} />
            ))}
          </div>
        </section>
      </div>

      <NewProjectDialog key={dialogKey} open={creating} onClose={() => setCreating(false)} onCreated={(p) => { setIdea(""); open(p, "/prepare/script"); }} initial={idea.trim() ? { name: firstLine(idea), note: idea.trim(), ratio } : undefined} />
      <EditProjectDialog projectId={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
