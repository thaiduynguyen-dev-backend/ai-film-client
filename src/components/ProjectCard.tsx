"use client";

import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { useAssetUrl } from "@/lib/assetImages";
import { openedLabel } from "@/lib/recent";
import type { Project } from "@/lib/workspace";

/** Thẻ dự án kiểu Toonflow: ảnh bìa lớn, tên đậm, dòng "mở gần nhất". Nút sửa hiện khi rê chuột. */
export function ProjectCard({ project, opened, onOpen, onEdit }: { project: Project; opened?: number; onOpen: () => void; onEdit?: () => void }) {
  const url = useAssetUrl(project.logoKey || undefined);
  const [broken, setBroken] = useState<string | null>(null); // url đã tải lỗi thì dùng chữ cái dự phòng
  return (
    <div className="group relative">
      <button onClick={onOpen} className="block w-full overflow-hidden rounded-2xl border border-line bg-surface text-left transition duration-300 hover:-translate-y-1 hover:border-accent/50 hover:shadow-[0_24px_50px_-22px_var(--accent)]">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-3">
          {url && broken !== url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt="" onError={() => setBroken(url)} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(145deg,color-mix(in_srgb,var(--accent)_30%,var(--surface-3)),var(--surface-2))]">
              <span className="text-[64px] font-semibold text-fg/70">{project.name.slice(0, 1).toUpperCase() || "?"}</span>
            </div>
          )}
          <span className="absolute left-3 top-3 rounded-md bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur">{project.ratio}</span>
        </div>
        <div className="px-4 pb-4 pt-3.5">
          <div className="truncate text-[16px] font-semibold">{project.name}</div>
          <div className="mt-1 truncate text-[12.5px] text-muted">{openedLabel(opened)} · {project.episodes.length} tập</div>
        </div>
      </button>
      {onEdit && (
        <button onClick={onEdit} aria-label={`Sửa dự án ${project.name}`} title="Sửa dự án" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg bg-black/55 text-white/90 opacity-0 backdrop-blur transition hover:bg-black/75 group-hover:opacity-100 [@media(hover:none)]:opacity-100 focus-visible:opacity-100">
          <Pencil size={15} />
        </button>
      )}
    </div>
  );
}

export function NewProjectCard({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="group flex aspect-auto min-h-[250px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-strong bg-[linear-gradient(160deg,color-mix(in_srgb,var(--accent)_10%,var(--surface)),var(--surface))] text-center transition duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-[0_24px_50px_-26px_var(--accent)]">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[image:var(--grad)] text-accent-ink shadow-[0_12px_28px_-8px_var(--accent)] transition group-hover:scale-110"><Plus size={28} /></span>
      <div>
        <div className="text-[16px] font-semibold">Tạo dự án mới</div>
        <div className="mt-1 text-[13px] text-muted">hoặc mở dự án đã có</div>
      </div>
    </button>
  );
}
