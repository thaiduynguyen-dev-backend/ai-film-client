"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

export type Project = {
  id: string;
  name: string;
  ratio: "9:16" | "16:9";
  episodes: string[];
  /** mô tả ngắn: thể loại, giọng điệu, ghi chú cho team */
  note?: string;
  /** dự án mẫu: chỉ có số liệu tổng quan */
  sample?: boolean;
};

/** Phần thông tin được phép sửa */
export type ProjectInput = { name: string; ratio: Project["ratio"]; episodeCount: number; note?: string };
type Edit = Partial<Pick<Project, "name" | "ratio" | "episodes" | "note">>;

const eps = (n: number) => Array.from({ length: n }, (_, i) => `T${i + 1}`);

/** Dự án có sẵn. Chỉ Reverse · T1 hiện có dữ liệu chi tiết; hai dự án còn lại là mẫu. */
export const BASE_PROJECTS: Project[] = [
  { id: "reverse", name: "Reverse", ratio: "9:16", episodes: eps(3), note: "Drama báo thù, lạnh, kiềm chế. Thị trường châu Âu và châu Mỹ." },
  { id: "hao-mon", name: "Hào Môn Đảo Ngược", ratio: "9:16", episodes: eps(20), sample: true, note: "Hào môn, đảo ngược quyền lực." },
  { id: "me-cung", name: "Mê Cung Bóng Tối", ratio: "16:9", episodes: eps(12), sample: true, note: "Giật gân, không gian kín." },
];
const BASE_IDS = new Set(BASE_PROJECTS.map((p) => p.id));

type Saved = { custom: Project[]; edits: Record<string, Edit>; projectId: string; episode: string };
const DEFAULT: Saved = { custom: [], edits: {}, projectId: "reverse", episode: "T1" };
const KEY = "afs-workspace";
const EVT = "afs-workspace-change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVT, cb);
  };
}
const getSnapshot = () => {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
};
const getServerSnapshot = () => "";

function parse(raw: string): Saved {
  if (!raw) return DEFAULT;
  try {
    const v = JSON.parse(raw) as Partial<Saved>;
    return { custom: v.custom ?? [], edits: v.edits ?? {}, projectId: v.projectId ?? DEFAULT.projectId, episode: v.episode ?? DEFAULT.episode };
  } catch {
    return DEFAULT;
  }
}

function write(next: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
  window.dispatchEvent(new Event(EVT));
}

/** Dự án có sẵn + dự án tự tạo, đã áp các chỉnh sửa của người dùng */
const merge = (s: Saved): Project[] => [...BASE_PROJECTS, ...s.custom].map((p) => (s.edits[p.id] ? { ...p, ...s.edits[p.id] } : p));

const slug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "du-an";
const clampCount = (n: number) => Math.max(1, Math.min(60, Math.round(n) || 1));

/**
 * Dự án và tập đang làm việc. Lưu ở localStorage (chỉ trong trình duyệt này) cho tới khi có backend.
 * Dùng useSyncExternalStore nên render server và client khớp nhau, không bị nháy.
 */
export function useWorkspace() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const saved = useMemo(() => parse(raw), [raw]);
  const projects = useMemo(() => merge(saved), [saved]);
  const project = projects.find((p) => p.id === saved.projectId) ?? projects[0];
  const episode = project.episodes.includes(saved.episode) ? saved.episode : project.episodes[0];
  const hasData = project.id === "reverse" && episode === "T1";

  const select = useCallback((projectId: string, ep?: string) => {
    const cur = parse(getSnapshot());
    const p = merge(cur).find((x) => x.id === projectId);
    if (!p) return;
    write({ ...cur, projectId, episode: ep && p.episodes.includes(ep) ? ep : p.episodes[0] });
  }, []);

  const create = useCallback((input: ProjectInput) => {
    const cur = parse(getSnapshot());
    const all = merge(cur);
    let id = slug(input.name);
    while (all.some((p) => p.id === id)) id += "-2";
    const p: Project = { id, name: input.name.trim(), ratio: input.ratio, episodes: eps(clampCount(input.episodeCount)), note: input.note?.trim() || undefined };
    write({ ...cur, custom: [...cur.custom, p], projectId: id, episode: "T1" });
    return p;
  }, []);

  /** Sửa thông tin dự án (kể cả dự án có sẵn). Không đổi id nên liên kết không bị gãy. */
  const update = useCallback((id: string, input: ProjectInput) => {
    const cur = parse(getSnapshot());
    const edit: Edit = { name: input.name.trim(), ratio: input.ratio, episodes: eps(clampCount(input.episodeCount)), note: input.note?.trim() || undefined };
    write({ ...cur, edits: { ...cur.edits, [id]: edit } });
  }, []);

  /** Chỉ xóa được dự án do người dùng tạo; dự án có sẵn thì không. */
  const remove = useCallback((id: string) => {
    if (BASE_IDS.has(id)) return false;
    const cur = parse(getSnapshot());
    const { [id]: _drop, ...edits } = cur.edits;
    void _drop;
    write({
      custom: cur.custom.filter((p) => p.id !== id),
      edits,
      projectId: cur.projectId === id ? "reverse" : cur.projectId,
      episode: cur.projectId === id ? "T1" : cur.episode,
    });
    return true;
  }, []);

  const isBase = useCallback((id: string) => BASE_IDS.has(id), []);

  return { projects, project, episode, hasData, select, create, update, remove, isBase };
}
