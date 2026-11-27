"use client";

import { useState } from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Check, ChevronsUpDown, LayoutGrid, Pencil, Plus } from "lucide-react";
import NewProjectDialog from "./NewProjectDialog";
import EditProjectDialog from "./EditProjectDialog";
import { useWorkspace } from "@/lib/workspace";

function Thumb({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-md bg-[linear-gradient(160deg,#ff9a2e,#c2410c)] text-[12px] font-bold text-white ring-1 ring-white/10"
      style={{ width: size, height: size * 1.4 }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export default function ProjectSwitcher() {
  const { projects, project, episode, select } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const openMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ left: r.left, top: r.bottom + 8 });
    setOpen((o) => !o);
  };

  return (
    <>
      <button
        onClick={openMenu}
        title={`${project.name} · Tập ${episode}. Bấm để đổi dự án hoặc tập`}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="sb-center group flex w-full items-center gap-3 rounded-xl border border-line bg-surface-2 p-2.5 text-left transition hover:border-accent"
      >
        <Thumb name={project.name} size={28} />
        <div className="sb-hide min-w-0 flex-1">
          <div className="truncate text-[13.5px] font-semibold">{project.name}</div>
          <div className="text-[11.5px] text-muted">Tập {episode} · {project.ratio}</div>
        </div>
        <ChevronsUpDown size={15} className="sb-hide text-subtle group-hover:text-accent" />
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onMouseDown={() => setOpen(false)} />
          <div
            className="palette-in fixed z-[61] w-[300px] overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_28px_70px_-24px_rgb(10_12_24/0.55)]"
            style={{ left: pos.left, top: pos.top }}
            role="dialog"
            aria-label="Chọn dự án và tập"
          >
            <div className="px-3 pb-1 pt-3 text-[10.5px] font-medium uppercase tracking-[0.14em] text-subtle">Dự án</div>
            <ul className="max-h-[220px] overflow-y-auto px-1.5">
              {projects.map((p) => (
                <li key={p.id}>
                  <button
                    onClick={() => select(p.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${p.id === project.id ? "bg-accent/12" : "hover:bg-surface-2"}`}
                  >
                    <Thumb name={p.name} size={22} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold">{p.name}</span>
                      <span className="block text-[11.5px] text-subtle">{p.episodes.length} tập · {p.ratio}</span>
                    </span>
                    {p.id === project.id && <Check size={15} className="text-accent" />}
                  </button>
                </li>
              ))}
            </ul>

            <div className="px-3 pb-1.5 pt-3 text-[10.5px] font-medium uppercase tracking-[0.14em] text-subtle">Tập của {project.name}</div>
            <div className="flex max-h-[96px] flex-wrap gap-1.5 overflow-y-auto px-3 pb-3">
              {project.episodes.map((ep) => (
                <button
                  key={ep}
                  onClick={() => { select(project.id, ep); setOpen(false); }}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[12.5px] font-semibold transition ${ep === episode ? "border-accent bg-accent/12 text-accent" : "border-line-strong text-muted hover:border-accent hover:text-fg"}`}
                >
                  {ep}
                </button>
              ))}
            </div>

            <div className="space-y-0.5 border-t border-line p-1.5">
              <button
                onClick={() => { setEditing(project.id); setOpen(false); }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition hover:bg-surface-2"
              >
                <Pencil size={16} className="text-subtle" /> Sửa thông tin dự án này
              </button>
              <Link
                href="/projects"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition hover:bg-surface-2"
              >
                <LayoutGrid size={16} className="text-subtle" /> Xem tất cả dự án
              </Link>
              <button
                onClick={() => { setCreating(true); setOpen(false); }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-medium text-accent transition hover:bg-accent/10"
              >
                <Plus size={16} /> Tạo dự án mới
              </button>
            </div>
          </div>
        </>,
        document.body,
      )}

      <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
      <EditProjectDialog projectId={editing} onClose={() => setEditing(null)} />
    </>
  );
}
