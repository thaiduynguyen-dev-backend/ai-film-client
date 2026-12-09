"use client";

import { useMemo } from "react";
import { useAllImports } from "./scriptImport";
import { useWorkspace } from "./workspace";

export type LibItem = {
  /** project:tập:tên */
  id: string;
  kind: "image" | "voice";
  name: string;
  /** Loại tài sản (Nhân vật, Địa điểm...) hoặc "Giọng" */
  type: string;
  projectId: string;
  projectName: string;
  episode: string;
  status: string;
  file: { key: string; fileName: string };
  at: number;
};

const TYPE_OF = (hint: string): string => {
  const h = hint.toLowerCase();
  if (/nhân vật|character|nv/.test(h)) return "Nhân vật";
  if (/trang phục|costume|outfit/.test(h)) return "Trang phục";
  if (/đạo cụ|prop/.test(h)) return "Đạo cụ";
  if (/giấy tờ|document|doc/.test(h)) return "Giấy tờ";
  if (/địa điểm|cảnh|location|scene|set/.test(h)) return "Địa điểm";
  return hint || "Khác";
};

/** Mọi ảnh tài sản và file giọng đã tải lên của tất cả dự án và tập. Cùng tên trong một dự án thì giữ bản của tập mới nhất. */
export function useLibrary(): LibItem[] {
  const all = useAllImports();
  const { projects } = useWorkspace();
  return useMemo(() => {
    const byId = new Map<string, LibItem>();
    for (const [key, st] of Object.entries(all)) {
      const [pid, ep] = key.split(":");
      const p = projects.find((x) => x.id === pid);
      if (!p) continue; // dữ liệu của dự án đã xóa
      for (const a of st.data.assets ?? []) {
        const img = st.assetImages?.[a.name];
        if (!img) continue;
        const id = `${pid}::${a.name}`;
        const prev = byId.get(id);
        if (prev && prev.at >= st.at) continue;
        byId.set(id, { id, kind: "image", name: a.name, type: TYPE_OF(a.type), projectId: pid, projectName: p.name, episode: ep, status: st.assetStatus[a.name] ?? "Chờ duyệt", file: img, at: st.at });
      }
      for (const [name, f] of Object.entries(st.voiceFiles ?? {})) {
        const id = `${pid}::voice::${name}`;
        const prev = byId.get(id);
        if (prev && prev.at >= st.at) continue;
        byId.set(id, { id, kind: "voice", name, type: "Giọng", projectId: pid, projectName: p.name, episode: ep, status: "Đã tạo", file: f, at: st.at });
      }
    }
    return [...byId.values()].sort((a, b) => b.at - a.at);
  }, [all, projects]);
}
