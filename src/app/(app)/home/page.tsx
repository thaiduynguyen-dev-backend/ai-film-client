"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUp, ChevronRight } from "lucide-react";
import { NewProjectCard, ProjectCard } from "@/components/ProjectCard";
import NewProjectDialog from "@/components/NewProjectDialog";
import EditProjectDialog from "@/components/EditProjectDialog";
import { markOpened, useOpened, useSortedProjects } from "@/lib/recent";
import { useWorkspace, type Project } from "@/lib/workspace";

const RATIOS: Project["ratio"][] = ["9:16", "16:9"];
/** Tên dự án gợi ý: dòng đầu của ý tưởng, tối đa 40 ký tự. */
const firstLine = (t: string) => t.trim().split(/\r?\n/)[0].slice(0, 40).trim();

/** Trang chủ kiểu Toonflow: gõ ý tưởng để mở ngay một dự án, và các dự án gần đây ngay bên dưới. */
export default function HomePage() {
  const router = useRouter();
  const { projects, select } = useWorkspace();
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

  // Gửi ý tưởng sang trang Agent (chưa chạy, người dùng bấm "Chạy agent" mới tốn tiền).
  const start = () => {
    if (!idea.trim()) return;
    router.push(`/agent?idea=${encodeURIComponent(idea.trim().slice(0, 1500))}&ratio=${encodeURIComponent(ratio)}`);
  };

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* nền chấm mờ ở góc phải, như Toonflow */}
      <div aria-hidden className="pointer-events-none absolute right-0 top-0 h-[620px] w-[60%] opacity-60 [mask-image:radial-gradient(closest-side,black,transparent)]" style={{ backgroundImage: "radial-gradient(var(--line-strong) 1.3px, transparent 1.3px)", backgroundSize: "16px 16px" }} />

      <div className="relative mx-auto w-full max-w-[1120px] px-10 pb-16 pt-24">
        <div className="flex items-center gap-4">
          <Image src="/icon.svg" alt="" width={46} height={46} unoptimized priority />
          <h1 className="text-[40px] font-semibold tracking-[-0.02em]">Hôm nay làm gì?</h1>
        </div>

        <div className="mt-8 rounded-[26px] border border-line-strong bg-surface p-5 shadow-[0_20px_50px_-30px_rgb(0_0_0/0.6)] transition focus-within:border-accent/60">
          <textarea
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); start(); } }}
            placeholder="Biến một ý tưởng truyện thành một đoạn phim ngắn…"
            rows={4}
            className="block w-full resize-none bg-transparent px-1 text-[17px] leading-relaxed outline-none placeholder:text-subtle"
          />
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-full bg-surface-2 p-1" role="group" aria-label="Tỉ lệ khung hình">
              {RATIOS.map((r) => (
                <button key={r} onClick={() => setRatio(r)} aria-pressed={ratio === r} className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${ratio === r ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}>{r}</button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-[12px] text-subtle sm:block">Ctrl + Enter để tiếp tục</span>
              <button onClick={start} disabled={!idea.trim()} aria-label="Gửi ý tưởng cho agent" title="Gửi ý tưởng cho agent viết kịch bản" className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accent-ink shadow-[0_10px_24px_-8px_var(--accent)] transition hover:brightness-110 active:scale-95 disabled:opacity-40">
                <ArrowUp size={21} strokeWidth={2.4} />
              </button>
            </div>
          </div>
        </div>

        <section className="mt-14">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-[20px] font-semibold">Dự án</h2>
            <Link href="/projects" className="flex items-center gap-0.5 rounded-lg bg-accent/10 px-3 py-1.5 text-[13.5px] font-medium text-accent transition hover:bg-accent/20">Xem thêm <ChevronRight size={15} /></Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <NewProjectCard onClick={() => setCreating(true)} />
            {sorted.slice(0, 2).map((p) => (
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
