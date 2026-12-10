"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutDashboard, Search } from "lucide-react";
import { NewProjectCard, ProjectCard } from "@/components/ProjectCard";
import NewProjectDialog from "@/components/NewProjectDialog";
import EditProjectDialog from "@/components/EditProjectDialog";
import { markOpened, useOpened, useSortedProjects } from "@/lib/recent";
import { useWorkspace, type Project } from "@/lib/workspace";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();

/** Lưới dự án kiểu Toonflow. Bảng tổng quan danh mục (tiến độ, chi phí, việc cần làm) nằm ở /portfolio. */
export default function Projects() {
  const router = useRouter();
  const { projects, select } = useWorkspace();
  const opened = useOpened();
  const sorted = useSortedProjects(projects);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const open = (p: Project, to = "/") => {
    markOpened(p.id);
    select(p.id);
    router.push(to);
  };
  const shown = sorted.filter((p) => !q || norm(p.name).includes(norm(q)));

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 pb-16 pt-8 sm:px-8 sm:pt-12 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-grad text-[26px] font-semibold sm:text-[32px] tracking-[-0.02em]">Dự án</h1>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <Link href="/portfolio" className="flex h-10 items-center gap-2 rounded-xl border border-line px-3.5 text-[13.5px] text-muted transition hover:border-line-strong hover:text-fg"><LayoutDashboard size={15} />Tổng quan danh mục</Link>
          <label className="flex h-10 min-w-0 flex-1 sm:w-[260px] sm:flex-none items-center gap-2 rounded-xl border border-line bg-surface px-3 text-subtle focus-within:border-accent/60">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm dự án…" className="w-full bg-transparent text-[14px] text-fg outline-none placeholder:text-subtle" />
          </label>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {!q && <NewProjectCard onClick={() => setCreating(true)} />}
        {shown.map((p) => (
          <ProjectCard key={p.id} project={p} opened={opened[p.id]} onOpen={() => open(p)} onEdit={() => setEditing(p.id)} />
        ))}
      </div>
      {q && shown.length === 0 && <p className="mt-10 text-center text-[14px] text-muted">Không có dự án nào khớp “{q}”.</p>}

      <NewProjectDialog open={creating} onClose={() => setCreating(false)} onCreated={(p) => open(p, "/prepare/script")} />
      <EditProjectDialog projectId={editing} onClose={() => setEditing(null)} />
    </div>
  );
}
