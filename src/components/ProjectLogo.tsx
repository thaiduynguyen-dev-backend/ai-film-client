"use client";

import { useAssetUrl } from "@/lib/assetImages";
import type { Project } from "@/lib/workspace";

/** Logo của dự án (ảnh lưu trên R2), hoặc chữ cái đầu của tên dự án nếu chưa có logo. */
export default function ProjectLogo({ project, size = 28, className = "" }: { project: Pick<Project, "name" | "logoKey">; size?: number; className?: string }) {
  const url = useAssetUrl(project.logoKey || undefined);
  const box = { width: size, height: size };
  if (project.logoKey && url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={`Logo ${project.name}`} style={box} className={`shrink-0 rounded-lg bg-white object-contain ring-1 ring-black/10 ${className}`} />;
  }
  return (
    <div
      style={{ ...box, fontSize: Math.max(11, Math.round(size * 0.42)) }}
      className={`flex shrink-0 items-center justify-center rounded-lg bg-[linear-gradient(160deg,var(--accent-2),var(--accent))] font-bold text-white ring-1 ring-white/10 ${className}`}
    >
      {project.name.slice(0, 1).toUpperCase() || "?"}
    </div>
  );
}
