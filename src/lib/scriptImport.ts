"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useWorkspace } from "./workspace";
import type { Asset } from "./domain";

/* =====================================================================
   KỊCH BẢN ĐÃ NHẬP: kết quả backend đọc và kiểm một tập (KB-TAP v1) bằng script của skill.
   Lưu theo từng dự án và từng tập, trong localStorage của trình duyệt này, cho tới khi dữ liệu được lưu ở backend.
   Câu trả lời "CẦN XÁC NHẬN" và trạng thái duyệt tài sản lưu cùng.
   ===================================================================== */

export type ImportedBeat = {
  id: string;
  scene: string | null;
  text: string;
  dialogs: { speaker: string; code: string; flag: string | null; quote: string }[];
  /** Có hành động chạm hoặc tác động lên người (mức nhạy cảm cần bản nhẹ) */
  contact: boolean;
  enter: string[];
  exit: string[];
  /** Clip được gợi ý gộp vào, ví dụ T2C01 */
  clip: string;
};

/** Một clip đã có prompt, đọc từ tab "Prompt video T{N}" của file xlsx (skill dựng phim ghi) */
export type ImportedPrompt = {
  clip: string;
  scene: string;
  seconds: number;
  shotCount: number;
  refs: string[];
  audio: string[];
  firstFrame: string;
  shots: { id: string; time: string; frame: string; station: string; move: string }[];
  prompt: string;
  chars: number;
  /** 12 khối của tool (Materials, REFERENCES, ... Lighting) */
  blocks: Record<string, string>;
  dialogue: string;
  startState: string;
  endState: string;
  review: string;
  warning: string;
  risk: string;
  rule: string;
};

export type ImportedScript = {
  source: "kbtap" | "xlsx";
  tap: number;
  title: string;
  /** Các tập có trong file xlsx (rỗng với file .md hoặc văn bản dán) */
  taps: number[];
  language: string;
  level: string;
  meta: Record<string, string>;
  /** Nhân vật khai trong KHOI_TAO và mã các cảnh (địa điểm) của tập */
  characters: string[];
  /** Trạng thái khởi tạo của từng nhân vật (KHOI_TAO), khóa là tên nhân vật hoặc "chung" */
  init?: Record<string, Record<string, string>>;
  scenes: string[];
  kieu_ket: string;
  kieu_ket_ly_do: string;
  beats: ImportedBeat[];
  clips: { clip: string; beats: string[]; seconds: number; shots: number }[];
  assets: { name: string; type: string }[];
  questions: { id: number; q: string }[];
  /** Có khi nhập từ xlsx đã có tab Prompt video của tập */
  /** Phiên bản skill kịch bản đã ghi file xlsx, kết quả tự kiểm ghi trong file, và phiên bản skill mà tool đang dùng để kiểm */
  fileSkill?: string;
  fileCheck?: string;
  toolSkill?: string;
  prompts?: ImportedPrompt[];
  imagePlans?: { type: string; name: string; usedFor: string; prompt: string; ratio: string; status: string }[];
  voicePlans?: { name: string; who: string; desc: string; sample: string; state: string }[];
  check: { errors: number; warnings: number; items: { level: "E" | "W"; code: string; where: string; msg: string }[] };
};

export type Stored = {
  data: ImportedScript;
  /** Câu trả lời cho các mục CẦN XÁC NHẬN, khóa là id câu hỏi */
  answers: Record<string, string>;
  /** Trạng thái duyệt ảnh của từng tài sản, khóa là tên tài sản */
  assetStatus: Record<string, Asset["status"]>;
  /** Ảnh đã tải lên R2 của từng tài sản, khóa là tên tài sản */
  assetImages?: Record<string, { key: string; fileName: string }>;
  /** File audio giọng đã tải lên R2 của từng giọng, khóa là tên giọng (ví dụ MaraVoice) */
  voiceFiles?: Record<string, { key: string; fileName: string }>;
  /** Ảnh tạo bằng Seedream chưa chọn làm ảnh chính, khóa là tên tài sản (mới nhất ở đầu) */
  assetCandidates?: Record<string, { key: string; at: number }[]>;
  /** Đã chọn vẫn tiếp tục dù bộ kiểm báo lỗi E (khi file do bản skill khác ghi) */
  ackErrors?: boolean;
  label: string;
  at: number;
};

const EVENT = "afs-script-import-change";
export const importKey = (projectId: string, ep: string) => `afs-import:${projectId}:${ep}`;

const read = (key: string): string => {
  try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
};
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
};
const write = (key: string, v: Stored | null) => {
  try {
    if (v) localStorage.setItem(key, JSON.stringify(v));
    else localStorage.removeItem(key);
  } catch { /* trình duyệt chặn lưu thì chỉ mất khi tải lại */ }
  window.dispatchEvent(new Event(EVENT));
};
const parse = (raw: string): Stored | null => {
  if (!raw) return null;
  try { return JSON.parse(raw) as Stored; } catch { return null; }
};

/** Kịch bản đã nhập của dự án và tập đang chọn (null nếu chưa nhập). */
export function useImportedScript() {
  const { project, episode, select, update } = useWorkspace();
  const key = importKey(project.id, episode);
  const raw = useSyncExternalStore(subscribe, () => read(key), () => "");
  const stored = useMemo(() => parse(raw), [raw]);

  /** Lưu kết quả nhập. Tập lấy theo số tập trong file; nếu dự án chưa có tập đó thì thêm và chuyển sang tập đó. */
  const save = useCallback((data: ImportedScript, label: string) => {
    if (!project.id) return;
    const ep = `T${data.tap}`;
    write(importKey(project.id, ep), { data, answers: {}, assetStatus: {}, label, at: Date.now() });
    if (!project.episodes.includes(ep)) {
      update(project.id, { name: project.name, ratio: project.ratio, episodeCount: Math.max(data.tap, project.episodes.length), note: project.note });
    }
    select(project.id, ep);
  }, [project, select, update]);

  const patch = useCallback((fn: (s: Stored) => Stored) => {
    const cur = parse(read(key));
    if (cur) write(key, fn(cur));
  }, [key]);

  return {
    stored,
    save,
    setAnswer: (id: number, value: string) => patch((s) => ({ ...s, answers: { ...s.answers, [String(id)]: value } })),
    setAssetStatus: (names: string[], status: Asset["status"]) =>
      patch((s) => ({ ...s, assetStatus: { ...s.assetStatus, ...Object.fromEntries(names.map((n) => [n, status])) } })),
    /** Gắn ảnh vừa tải lên cho tài sản; ảnh mới thì quay về chờ duyệt */
    setAssetImage: (name: string, image: { key: string; fileName: string }) =>
      patch((s) => {
        const { [name]: _old, ...status } = s.assetStatus;
        void _old;
        return { ...s, assetImages: { ...(s.assetImages ?? {}), [name]: image }, assetStatus: status };
      }),
    addCandidate: (name: string, c: { key: string; at: number }) =>
      patch((s) => ({ ...s, assetCandidates: { ...(s.assetCandidates ?? {}), [name]: [c, ...(s.assetCandidates?.[name] ?? [])].slice(0, 24) } })),
    removeCandidate: (name: string, key: string) =>
      patch((s) => ({ ...s, assetCandidates: { ...(s.assetCandidates ?? {}), [name]: (s.assetCandidates?.[name] ?? []).filter((c) => c.key !== key) } })),
    setVoiceFile: (name: string, file: { key: string; fileName: string }) =>
      patch((s) => ({ ...s, voiceFiles: { ...(s.voiceFiles ?? {}), [name]: file } })),
    /** Ghi prompt ảnh của một tài sản (Agent viết hoặc bạn sửa); chưa có dòng kế hoạch ảnh thì tạo mới */
    setImagePrompt: (name: string, prompt: string) =>
      patch((s) => {
        const plans = s.data.imagePlans ?? [];
        const has = plans.some((p) => p.name === name);
        const asset = s.data.assets.find((a) => a.name === name);
        return { ...s, data: { ...s.data, imagePlans: has ? plans.map((p) => (p.name === name ? { ...p, prompt } : p)) : [...plans, { type: asset?.type ?? "", name, usedFor: "", prompt, ratio: "", status: "" }] } };
      }),
    /** Ghi prompt clip do Agent viết (thay prompt cũ cùng mã clip) */
    setPrompts: (ps: ImportedPrompt[]) =>
      patch((s) => {
        const codes = new Set(ps.map((p) => p.clip));
        return { ...s, data: { ...s.data, prompts: [...(s.data.prompts ?? []).filter((p) => !codes.has(p.clip)), ...ps] } };
      }),
    setAckErrors: (v: boolean) => patch((s) => ({ ...s, ackErrors: v })),
    clear: () => write(key, null),
  };
}

const PREFIX = "afs-import:";

/** Mọi kịch bản đã nhập (mọi dự án, mọi tập), khóa là "projectId:T2". Dùng cho trang Tất cả dự án. */
export function useAllImports() {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => {
      try {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(PREFIX)) keys.push(k);
        }
        keys.sort();
        return keys.map((k) => `${k}${localStorage.getItem(k) ?? ""}`).join("");
      } catch { return ""; }
    },
    () => "",
  );
  return useMemo(() => {
    const out: Record<string, Stored> = {};
    if (!snapshot) return out;
    for (const row of snapshot.split("")) {
      const [k, raw] = row.split("");
      const v = parse(raw ?? "");
      if (k && v) out[k.slice(PREFIX.length)] = v;
    }
    return out;
  }, [snapshot]);
}

export type ImportRequest =
  | { kind: "kbtap" | "xlsx"; file: File; tap?: number; skill?: string }
  | { kind: "text"; text: string; skill?: string };

/** Một skill dựng phim có trên máy chủ (mỗi skill một thư mục trong server/skills) */
export type SkillInfo = { id: string; name: string; version: string; format: "v35" | "khác"; isDefault: boolean };

const SKILL_KEY = (pid: string) => `afs-skill:${pid}`;

/** Danh sách skill trên máy chủ và skill đang chọn cho dự án (nhớ theo dự án trong trình duyệt). */
export const NO_SKILL = "none";
export function useSkills() {
  const { project } = useWorkspace();
  const [list, setList] = useState<SkillInfo[]>([]);
  const [chosen, setChosen] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    fetch("/api/imports/skills")
      .then((r) => (r.ok ? r.json() : []))
      .then((l: SkillInfo[]) => { if (alive) setList(l); })
      .catch(() => { /* không có danh sách thì dùng skill mặc định của máy chủ */ });
    return () => { alive = false; };
  }, []);
  // Chọn của dự án: ưu tiên lựa chọn trong phiên này, rồi tới lựa chọn đã nhớ (chỉ đọc sau khi có danh sách, tức là sau khi mount)
  const remembered = () => { try { return localStorage.getItem(SKILL_KEY(project.id)) ?? ""; } catch { return ""; } };
  const picked = chosen[project.id] ?? (list.length ? remembered() : "");

  // "none": nhập mà không chạy bộ kiểm của skill
  const skill = picked === NO_SKILL ? NO_SKILL : list.some((x) => x.id === picked) ? picked : (list.find((x) => x.isDefault) ?? list[0])?.id ?? "";
  const pick = (id: string) => {
    setChosen((c) => ({ ...c, [project.id]: id }));
    try { localStorage.setItem(SKILL_KEY(project.id), id); } catch { /* chỉ mất khi tải lại */ }
  };

  /** Thêm skill từ file .skill. Trả id skill mới; ném Error tiếng Việt nếu lỗi. */
  const add = async (file: File, replace = false) => {
    const fd = new FormData();
    fd.set("file", file);
    if (replace) fd.set("replace", "1");
    let res: Response;
    try { res = await fetch("/api/imports/skills", { method: "POST", body: fd }); } catch { throw new Error("Không kết nối được máy chủ."); }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const m = body?.message;
      throw Object.assign(new Error((Array.isArray(m) ? m.join(", ") : m) || `Máy chủ trả lỗi ${res.status}.`), { exists: /Đã có skill/.test(String(m)) });
    }
    setList(body.skills as SkillInfo[]);
    pick(body.id as string);
    return body.id as string;
  };

  return { list, skill, pick, add };
}

/** Gửi lên backend (qua cầu /api của Next.js). Ném Error có thông báo tiếng Việt, đọc được. */
export async function importScript(req: ImportRequest): Promise<ImportedScript> {
  let res: Response;
  try {
    if (req.kind === "text") {
      res = await fetch("/api/imports/script", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "text", text: req.text, skill: req.skill }) });
    } else {
      const fd = new FormData();
      fd.set("kind", req.kind);
      if (req.tap) fd.set("tap", String(req.tap));
      if (req.skill) fd.set("skill", req.skill);
      fd.set("file", req.file);
      res = await fetch("/api/imports/script", { method: "POST", body: fd });
    }
  } catch {
    throw new Error("Không kết nối được máy chủ. Kiểm tra backend đã chạy và client đã cấu hình BACKEND_URL.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const m = body?.message;
    throw new Error((Array.isArray(m) ? m.join(", ") : m) || `Máy chủ trả lỗi ${res.status}.`);
  }
  return body as ImportedScript;
}
