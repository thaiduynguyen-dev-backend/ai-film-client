"use client";

import { useMemo } from "react";
import { LIMITS, type Asset, type Clip, type Gate, type Voice } from "./domain";
import { useImportedScript, type Stored } from "./scriptImport";
import { clipRunOf, useRuns, type Run } from "./runs";
import { syncRunData, type Shot, type SizeClass } from "./shots";
import { useWorkspace } from "./workspace";

/* =====================================================================
   DỮ LIỆU THẬT CỦA MỘT TẬP, suy ra từ kịch bản đã nhập (không còn dữ liệu mẫu).
   - Clip: theo gợi ý gộp beat của bộ đọc kịch bản. Prompt, shot, video chưa có cho tới khi bạn tạo.
   - Tài sản: các tài sản mới hoặc chưa có ảnh mà kịch bản nhắc tới.
   ===================================================================== */

export type EpisodeData = {
  /** Đã nhập kịch bản cho tập này */
  ready: boolean;
  tap: number | null;
  title: string;
  clips: Clip[];
  assets: Asset[];
  voices: Voice[];
  /** Shot tách từ shot list của prompt */
  shots: Shot[];
  gates: Gate[];
  /** Số cổng đã qua trên tổng số cổng */
  progress: number;
  questionsLeft: number;
  imagesApproved: number;
};

const EMPTY: EpisodeData = { ready: false, tap: null, title: "", clips: [], assets: [], voices: [], shots: [], gates: [], progress: 0, questionsLeft: 0, imagesApproved: 0 };

const mentions = (hay: string, name: string) => new RegExp(`(^|[^A-Za-z0-9_])${name}([^A-Za-z0-9_]|$)`, "i").test(hay);

const sizeClassOf = (frame: string): SizeClass => {
  const f = frame.toLowerCase();
  if (/insert|extreme close|macro|detail/.test(f)) return "insert";
  if (/close/.test(f)) return "close";
  if (/medium|mid/.test(f)) return "medium";
  return "wide";
};

const assetType = (name: string, hint: string, characters: string[]): Asset["type"] => {
  if (characters.includes(name) || hint === "Nhân vật") return "Nhân vật";
  if (hint === "Địa điểm") return "Địa điểm";
  if (hint === "Đạo cụ") return "Đạo cụ";
  return "Đạo cụ";
};

export function deriveEpisode(stored: Stored | null, ratio: string, runs: Record<string, Run[]> = {}, now = 0): EpisodeData {
  if (!stored) return EMPTY;
  const d = stored.data;
  const characters = d.characters ?? [];

  // ---- Clip: theo gợi ý gộp beat
  const beatText = (ids: string[]) => {
    const bs = d.beats.filter((b) => ids.includes(b.id));
    return {
      bs,
      hay: bs.map((b) => [b.text, ...b.dialogs.map((x) => `${x.speaker} ${x.quote}`), ...b.enter, ...b.exit].join(" ")).join(" "),
      speakers: Array.from(new Set(bs.flatMap((b) => b.dialogs.filter((x) => x.quote).map((x) => x.speaker)))),
    };
  };
  const names = [...characters, ...d.assets.map((a) => a.name).filter((n) => !characters.includes(n))];
  const clips: Clip[] = d.clips.map((c, i) => {
    const { bs, hay, speakers } = beatText(c.beats);
    return {
      id: c.clip,
      scene: bs.find((b) => b.scene)?.scene ?? "",
      dur: Math.max(4, Math.min(LIMITS.maxClip, Math.round(c.seconds))),
      shots: Math.max(1, Math.min(LIMITS.maxShot, c.shots)),
      refs: names.filter((n) => mentions(hay, n)),
      audio: speakers.filter((s) => characters.includes(s)).map((s) => `${s}Voice`),
      risk: bs.some((b) => b.contact) ? "Trung bình" : "Thấp",
      status: "Nháp",
      versions: 0,
      checks: [],
      blocks: {},
      dependsOn: i > 0 ? d.clips[i - 1].clip : undefined,
    };
  });

  // ---- Kết quả chạy (mô phỏng): trạng thái, số lần chạy và video của từng clip
  for (const c of clips) {
    const r = clipRunOf(runs[c.id], now);
    if (!r) continue;
    c.run = r;
    c.versions = r.count;
    c.status = r.status === "running" ? "Đang chạy" : r.status === "failed" ? (/SensitiveContent/.test(r.error?.code ?? "") ? "Bị chặn" : "Lỗi") : r.fullDone ? "Thành công" : "Nháp";
  }

  // ---- Prompt đã có (từ tab "Prompt video"): thay số liệu ước lượng bằng số liệu thật của prompt
  const shots: Shot[] = [];
  for (const pr of d.prompts ?? []) {
    const c = clips.find((x) => x.id === pr.clip);
    if (!c) continue;
    c.dur = Math.max(4, Math.min(LIMITS.maxClip, Math.round(pr.seconds || c.dur)));
    c.shots = Math.max(1, Math.min(LIMITS.maxShot, pr.shotCount || pr.shots.length || c.shots));
    if (pr.refs.length) c.refs = pr.refs;
    if (pr.audio.length) c.audio = pr.audio;
    if (pr.scene) c.scene = pr.scene;
    if (pr.risk === "Thấp" || pr.risk === "Trung bình" || pr.risk === "Cao") c.risk = pr.risk;
    c.blocks = { ...pr.blocks };
    if (pr.prompt && !Object.keys(pr.blocks).length) c.plain = pr.prompt;
    if (pr.warning) c.checks = [{ code: "NOTE", level: "WARN", msg: pr.warning, where: "Ghi chú của skill" }];
    pr.shots.forEach((sh, i) => {
      const m = sh.time.match(/([\d.,]+)\s*-\s*([\d.,]+)/);
      const a = m ? Number(m[1].replace(",", ".")) : 0;
      const b = m ? Number(m[2].replace(",", ".")) : 0;
      shots.push({
        id: `${pr.clip}-${sh.id}`, clip: pr.clip, n: i + 1, start: a, end: b,
        size: sh.frame, sizeClass: sizeClassOf(sh.frame), angle: "", move: sh.move, station: sh.station.replace(/^trạm\s*/i, ""),
        action: [sh.frame, sh.station, sh.move].filter(Boolean).join(" · "), chars: [],
      });
    });
  }

  // ---- Tài sản
  const assets: Asset[] = d.assets.map((a, i) => {
    const type = assetType(a.name, a.type, characters);
    const image = stored.assetImages?.[a.name];
    const status = stored.assetStatus[a.name] ?? (image ? "Chờ duyệt" : "Chưa tạo");
    const used = clips.filter((c) => c.refs.includes(a.name)).map((c) => c.id);
    const plan = d.imagePlans?.find((p) => p.name === a.name);
    return {
      id: `a${i + 1}`,
      prompt: plan?.prompt || undefined,
      type,
      name: a.name,
      usedIn: used.length ? (used.length > 2 ? `${used[0]}–${used[used.length - 1]}` : used.join(", ")) : "",
      ratio: ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"].includes(plan?.ratio ?? "") ? plan!.ratio : type === "Nhân vật" || type === "Địa điểm" || type === "Trang phục" ? ratio : "1:1",
      status,
      image,
      versions: image ? 1 : 0,
    };
  });
  const approved = assets.filter((a) => a.status === "Đã duyệt").length;

  // ---- Giọng: mỗi nhân vật một giọng tham chiếu (tạo ngoài tool, ví dụ ElevenLabs)
  const voices: Voice[] = characters.map((c) => {
    const plan = d.voicePlans?.find((v) => v.who === c);
    const name = plan?.name || `${c}Voice`;
    const file = stored.voiceFiles?.[name];
    return { name, who: c, desc: plan?.desc ?? "", state: file ? "Đã tạo" : "Chưa tạo", file };
  });

  // ---- Các cổng
  const questionsLeft = d.questions.filter((q) => !(stored.answers[String(q.id)] ?? "").trim()).length;
  const when = new Date(stored.at).toLocaleString("vi-VN", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
  const defs: { key: string; label: string; href: string; done: boolean; note: string }[] = [
    { key: "import", label: "Nhập kịch bản", href: "/prepare/script", done: true, note: when },
    { key: "confirm", label: "Chờ xác nhận", href: "/prepare/script", done: questionsLeft === 0, note: questionsLeft ? `${questionsLeft} câu chưa trả lời` : "Đã trả lời hết" },
    { key: "assets", label: "Tài sản", href: "/prepare/assets", done: true, note: `${assets.length} tài sản cần ảnh` },
    { key: "images", label: "Duyệt ảnh", href: "/prepare/assets", done: approved === assets.length, note: `${approved}/${assets.length} ảnh đã duyệt` },
    { key: "voice", label: "Giọng", href: "/prepare/assets", done: voices.length === 0, note: `0/${voices.length} giọng đã tạo` },
    { key: "prompt", label: "Viết prompt", href: "/clip/edit", done: (d.prompts?.length ?? 0) >= clips.length && clips.length > 0, note: d.prompts?.length ? `${d.prompts.length}/${clips.length} clip đã có prompt` : "" },
    { key: "run", label: "Chạy", href: "/canvas", done: clips.length > 0 && clips.every((c) => c.run?.fullDone), note: `${clips.filter((c) => c.run?.fullDone).length}/${clips.length} clip đã chạy (mô phỏng)` },
    { key: "feedback", label: "Feedback", href: "/clip/confirm", done: clips.length > 0 && clips.every((c) => c.run?.fullConfirmed), note: `${clips.filter((c) => c.run?.fullConfirmed).length}/${clips.length} khung cuối đã xác nhận` },
    { key: "ledger", label: "Sổ chuẩn", href: "/notes/ledger", done: false, note: "" },
    { key: "next", label: "Yêu cầu tập sau", href: "/notes/ledger", done: false, note: "" },
  ];
  const firstOpen = defs.findIndex((g) => !g.done);
  const gates: Gate[] = defs.map((g, i) => {
    if (g.done) return { key: g.key, label: g.label, status: "done", by: "—", at: g.note, href: g.href };
    if (i === firstOpen) return { key: g.key, label: g.label, status: "active", by: "—", at: g.note, href: g.href };
    return { key: g.key, label: g.label, status: g.key === "voice" ? "todo" : "locked", by: "—", at: g.key === "voice" ? g.note : `Chặn bởi: ${defs[firstOpen]?.label ?? ""}`, href: g.href };
  });

  return {
    ready: true,
    tap: d.tap,
    title: d.title,
    clips,
    assets,
    voices,
    shots,
    gates,
    progress: defs.filter((g) => g.done).length,
    questionsLeft,
    imagesApproved: approved,
  };
}

/** Dữ liệu của tập đang chọn trong dự án đang chọn. */
export function useEpisode(): EpisodeData {
  const { project } = useWorkspace();
  const { stored } = useImportedScript();
  const { runs, now } = useRuns();
  return useMemo(() => {
    const d = deriveEpisode(stored, project.ratio, runs, now);
    syncRunData(d.shots, Object.fromEntries(d.clips.flatMap((c) => (c.run?.videoUrl ? [[c.id, c.run.videoUrl]] : []))));
    return d;
  }, [stored, project.ratio, runs, now]);
}
