import type { Edge, Node } from "@xyflow/react";
import { costOf, wordCount, PROMPT_WORDS_RECOMMENDED, ARK_MODELS, type ModelId, type Resolution } from "./ark";
import { BLOCKS, LIMITS, REFS_BLOCK, TIMELINE_BLOCK, type Asset, type Clip, type Voice } from "./domain";
import { totalChars, type PromptVersion } from "./prompts";
import { DEFAULT_OPTS, type CanvasSaved, type ClipOpts, type CustomNode } from "./canvasState";

/* =====================================================================
   DỰNG ĐỒ THỊ CANVAS TỪ DỮ LIỆU CỦA TẬP.
   - Mỗi tài sản, mỗi giọng và mỗi clip là một node, cộng các node bạn tự tạo.
   - Tài sản/giọng nối vào clip nào khi clip đó dùng tên của nó (từ kịch bản, từ @Tên trong prompt,
     hoặc bạn nối thêm). Clip không tự nối với clip trước: muốn dùng khung cuối thì chụp khung hình.
   ===================================================================== */

export const LANES = ["Nhân vật", "Địa điểm", "Đạo cụ", "Trang phục", "Giấy tờ", "Giọng"] as const;
export type Lane = (typeof LANES)[number];

const COLS = 4;
export const DIM = { assetW: 148, assetH: 210, voiceH: 118, gap: 18, laneH: 34, clipW: 340, clipH: 268, clipGap: 40 } as const;

export type ClipView = {
  clip: Clip;
  /** Khối prompt hiệu lực: phiên bản đang dùng, cộng bản nháp mô tả shot nếu có */
  blocks: Record<string, string>;
  text: string;
  dirty: boolean;
  chars: number;
  words: number;
  refs: string[];
  blockers: string[];
  warnings: string[];
  opts: ClipOpts;
  cost: number;
  ready: boolean;
};

export type NameInfo = { kind: "asset" | "voice"; lane: Lane; asset?: Asset; voice?: Voice; /** Id của node trên canvas */ nodeId: string; /** Có khi là node bạn tự tạo */ custom?: CustomNode };

export const nodeIdOf = (kind: "asset" | "voice", name: string) => `${kind === "asset" ? "a" : "v"}:${name}`;
export const clipNodeId = (id: string) => `c:${id}`;
export const customNodeId = (c: CustomNode) => (c.kind === "video" ? clipNodeId(c.id) : `x:${c.id}`);

export function indexNames(assets: Asset[], voices: Voice[], custom: CustomNode[] = []): Map<string, NameInfo> {
  const m = new Map<string, NameInfo>();
  for (const a of assets) m.set(a.name, { kind: "asset", lane: a.type, asset: a, nodeId: nodeIdOf("asset", a.name) });
  for (const v of voices) m.set(v.name, { kind: "voice", lane: "Giọng", voice: v, nodeId: nodeIdOf("voice", v.name) });
  for (const c of custom) {
    if (c.kind === "image") {
      // Ảnh bạn tự đưa vào (tải lên hoặc chụp từ video) được coi là tài sản ảnh bình thường và đã duyệt
      const asset: Asset = { id: c.id, type: "Đạo cụ", name: c.name, usedIn: "", ratio: "", status: c.file ? "Đã duyệt" : "Chưa tạo", versions: 1, image: c.file, src: "upload" };
      m.set(c.name, { kind: "asset", lane: "Đạo cụ", asset, nodeId: customNodeId(c), custom: c });
    } else if (c.kind === "audio") {
      const voice: Voice = { name: c.name, who: "", desc: "", state: c.file ? "Đã tạo" : "Chưa tạo", file: c.file };
      m.set(c.name, { kind: "voice", lane: "Giọng", voice, nodeId: customNodeId(c), custom: c });
    }
  }
  return m;
}

const uniq = <T,>(a: T[]) => Array.from(new Set(a));
const MENTION = /@([A-Za-z][A-Za-z0-9_]*)/g;

/** Dòng của khối Reference Asset Roles nhắc tới @Tên nào (tên đầu tiên trong dòng) */
const AT_LINE = /@([A-Za-z][A-Za-z0-9_]*)/;
const pretty = (n: string) => n.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
const spaced = (n: string) => n.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").toLowerCase();
const norm = (t: string) => t.split("\n").filter((l) => l.trim()).join("\n");

/** Dòng mô tả mặc định của một tham chiếu trong khối Reference Asset Roles (theo mẫu vàng ver 35). */
export function refLine(name: string, info: NameInfo): string {
  if (info.kind === "voice") return `@${name} is ${info.voice?.who || "the character"}'s voice.`;
  if (info.lane === "Nhân vật") return `${pretty(name)} maps to @${name}; use only the face, hairstyle and clothing.`;
  if (info.lane === "Địa điểm") return `The ${spaced(name)} maps to @${name}; use only space, materials, lighting.`;
  return `The ${spaced(name)} maps to @${name}; use only its structure, material, colour.`;
}

/**
 * Ghép khối Reference Asset Roles theo các tham chiếu của clip, giữ nguyên các dòng đã có:
 * tham chiếu còn nối thì giữ dòng cũ, tham chiếu mới thì thêm dòng mặc định, tham chiếu đã gỡ thì bỏ dòng.
 * Dòng của tên mà tool không biết (ví dụ ảnh storyboard hay khung cuối) và dòng không có @ luôn được giữ.
 */
export function composeReferences(base: string, refs: string[], names: Map<string, NameInfo>): string {
  const keep: { name: string | null; line: string }[] = [];
  for (const ln of base.split("\n")) {
    if (!ln.trim()) continue;
    const m = AT_LINE.exec(ln);
    keep.push({ name: m ? m[1] : null, line: ln });
  }
  const kept = keep.filter((x) => !x.name || !names.has(x.name) || refs.includes(x.name));
  const have = new Set(kept.map((x) => x.name));
  const fresh = refs.filter((n) => !have.has(n) && names.has(n)).map((n) => refLine(n, names.get(n)!));
  return [...kept.map((x) => x.line), ...fresh].join("\n");
}

export function viewOfClip(
  clip: Clip,
  names: Map<string, NameInfo>,
  saved: CanvasSaved,
  versions: PromptVersion[] | undefined,
  ratio: string,
): ClipView {
  const free = !!clip.free || clip.plain !== undefined;
  const rn = saved.rename;
  const mapName = (n: string) => rn[n] ?? n;
  const renameIn = (t: string) => (Object.keys(rn).length ? t.replace(/@([A-Za-z][A-Za-z0-9_]*)/g, (m, n: string) => (rn[n] ? `@${rn[n]}` : m)) : t);
  const act = (versions ?? []).find((v) => v.active) ?? (versions ?? [])[(versions ?? []).length - 1];
  const base0: Record<string, string> = free ? {} : act ? act.blocks : clip.blocks;
  const base: Record<string, string> = Object.fromEntries(Object.entries(base0).map(([k, v]) => [k, renameIn(v)]));
  const draft0 = saved.drafts[clip.id];
  const draft = draft0 === undefined ? undefined : renameIn(draft0);
  // Chưa sửa gì thì hiển thị mô tả của kịch bản kèm @ ở các tên tham chiếu (để nối theo @ ngay từ đầu)
  const seed = (t: string) => {
    if (clip.free) return t;
    let out = t;
    for (const n of uniq(clip.refs.map(mapName))) {
      out = out.replace(new RegExp(`(?<![@A-Za-z0-9_])${n}(?![A-Za-z0-9_])`, "g"), `@${n}`);
      // Kịch bản hay viết thường hoặc tách chữ ("wallet", "Bakery A"): nếu chưa có @Tên thì nối theo cách viết đó
      if (!new RegExp(`@${n}(?![A-Za-z0-9_])`).test(out)) {
        const words = spaced(n).split(" ").join("\\s+");
        out = out.replace(new RegExp(`(?<![@A-Za-z0-9_])${words}(?![A-Za-z0-9_])`, "gi"), `@${n}`);
      }
    }
    const voice = uniq(clip.audio.map(mapName)).filter((n) => !new RegExp(`@${n}(?![A-Za-z0-9_])`).test(out));
    return voice.length ? `${out.trimEnd()}\nVoices: ${voice.map((n) => `@${n}`).join(" ")}` : out;
  };
  const text = draft ?? seed(clip.plain !== undefined ? renameIn(clip.plain) : (base[TIMELINE_BLOCK] ?? ""));
  const pre: Record<string, string> = { ...base, [TIMELINE_BLOCK]: text };
  // Tham chiếu chỉ tính từ @Tên trong mô tả (không đếm khối REFERENCES vì khối đó tự ghép từ các tham chiếu)
  const preFull = BLOCKS.filter((b) => b !== REFS_BLOCK).map((b) => pre[b] ?? "").join("\n");

  const mentioned = uniq(Array.from(preFull.matchAll(MENTION), (m) => m[1])).filter((n) => names.has(n));
  // Chưa có chữ nào thì nối sẵn theo kịch bản (tài sản nằm trong cảnh của clip), để AI viết hoặc người soạn có sẵn tham chiếu
  const fromScript = !preFull.trim() ? uniq([...clip.refs.map(mapName), ...clip.audio.map(mapName)]).filter((n) => names.has(n)) : [];
  const refs = mentioned.length ? mentioned : fromScript;

  // Khối REFERENCES tự ghép theo tham chiếu đã nối (clip tự tạo không có 12 khối nên bỏ qua)
  const refsBlock = free ? "" : composeReferences(base[REFS_BLOCK] ?? "", refs, names);
  const blocks: Record<string, string> = { ...pre };
  if (!free && (refsBlock || base[REFS_BLOCK])) blocks[REFS_BLOCK] = refsBlock;
  const full = BLOCKS.map((b) => blocks[b] ?? "").join("\n");
  const hasBase = BLOCKS.some((b) => (base[b] ?? "").trim());
  const refsChanged = !free && hasBase && norm(refsBlock) !== norm(base[REFS_BLOCK] ?? "");

  const missing = BLOCKS.filter((b) => !(blocks[b] ?? "").trim());
  const chars = free ? text.length : totalChars(blocks);
  const words = wordCount(full);
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (free) { if (!text.trim()) blockers.push("Chưa có prompt"); }
  else if (missing.length === BLOCKS.length) blockers.push("Chưa có prompt");
  else if (missing.length) blockers.push(`Prompt thiếu khối: ${missing.join(", ")}`);
  // Chỉ cảnh báo, không chặn gửi: giới hạn này là khuyến nghị, nếu BytePlus từ chối thật thì lỗi sẽ hiện sau khi gửi (không tốn tiền)
  if (chars > LIMITS.charLimit) warnings.push(`Prompt dài ${chars.toLocaleString("vi-VN")} ký tự, vượt mức khuyến nghị ${LIMITS.charLimit.toLocaleString("vi-VN")}. Vẫn gửi được, nhưng prompt càng dài càng dễ lệch`);

  const assetRefs = refs.map((n) => names.get(n)).filter((x): x is NameInfo => !!x && x.kind === "asset");
  const noImage = assetRefs.filter((x) => !x.asset?.image).map((x) => x.asset!.name);
  const pending = assetRefs.filter((x) => x.asset?.image && x.asset.status !== "Đã duyệt").map((x) => x.asset!.name);
  if (noImage.length) blockers.push(`Chưa có ảnh: ${noImage.join(", ")}`);
  if (pending.length) blockers.push(`Chưa duyệt ảnh: ${pending.join(", ")}`);
  if (clip.run?.status === "running") blockers.push("Clip đang được tạo");

  const voiceRefs = refs.filter((n) => names.get(n)?.kind === "voice" && !names.get(n)?.voice?.file);
  if (voiceRefs.length) warnings.push(`Chưa có file audio: ${voiceRefs.join(", ")}`);
  if (words > PROMPT_WORDS_RECOMMENDED) warnings.push(`Prompt ${words.toLocaleString("vi-VN")} từ, BytePlus khuyến nghị tối đa ${PROMPT_WORDS_RECOMMENDED.toLocaleString("vi-VN")} từ`);
  const known = new Set(Array.from((base[REFS_BLOCK] ?? "").split("\n"), (l) => AT_LINE.exec(l)?.[1]).filter(Boolean) as string[]);
  const unknown = uniq(Array.from(text.matchAll(MENTION), (m) => m[1])).filter((n) => !names.has(n) && !known.has(n));
  for (const u of unknown) {
    const sug = Array.from(names.keys()).filter((k) => k.toLowerCase().startsWith(u.toLowerCase())).slice(0, 3);
    blockers.push(`@${u} không khớp tài sản nào${sug.length ? `, gợi ý: ${sug.join(", ")}` : ""}`);
  }

  const opts = { ...DEFAULT_OPTS, ...(saved.opts[clip.id] ?? {}) };
  const model: ModelId = opts.draft ? "2.5" : opts.model;
  const maxImg = ARK_MODELS[model].maxImages;
  if (assetRefs.length > maxImg) blockers.push(`${assetRefs.length} ảnh tham chiếu, ${ARK_MODELS[model].label} nhận tối đa ${maxImg}`);
  const res: Resolution = opts.draft ? "480p" : ARK_MODELS[model].resolutions.includes(opts.res) ? opts.res : ARK_MODELS[model].resolutions[ARK_MODELS[model].resolutions.length - 1];
  const dur = opts.dur ?? clip.dur;
  const cost = costOf(model, res, ratio, dur);

  return { clip, blocks, text, dirty: !free && ((draft !== undefined && draft !== (base[TIMELINE_BLOCK] ?? "")) || refsChanged), chars, words, refs, blockers, warnings, opts: { ...opts, res }, cost, ready: blockers.length === 0 };
}

/** Node và vị trí ban đầu. Vị trí bạn đã kéo (saved.pos) được ưu tiên. */
export function buildNodes(clips: Clip[], assets: Asset[], voices: Voice[], saved: CanvasSaved, title: string): Node[] {
  const out = buildBase(clips, assets, voices, saved, title);
  // Node bạn tự tạo: kéo và xóa được, vị trí lấy từ nơi bạn bấm chuột phải
  for (const c of saved.custom) {
    const id = customNodeId(c);
    const type = c.kind === "video" ? "clip" : c.kind === "image" ? "cimage" : c.kind === "audio" ? "caudio" : "ctext";
    out.push({ id, type, position: saved.pos[id] ?? { x: c.x, y: c.y }, data: { id: c.id }, deletable: true });
  }
  return out;
}

function buildBase(clips: Clip[], assets: Asset[], voices: Voice[], saved: CanvasSaved, title: string): Node[] {
  const out: Node[] = [];
  const { assetW, assetH, voiceH, gap, laneH, clipW, clipH, clipGap } = DIM;
  const at = (id: string, x: number, y: number) => saved.pos[id] ?? { x, y };

  let y = 0;
  for (const lane of LANES) {
    const items = lane === "Giọng" ? voices.map((v) => ({ id: nodeIdOf("voice", v.name), name: v.name, type: "voice" as const })) : assets.filter((a) => a.type === lane).map((a) => ({ id: nodeIdOf("asset", a.name), name: a.name, type: "asset" as const }));
    if (!items.length) continue;
    const h = lane === "Giọng" ? voiceH : assetH;
    out.push({ id: `l:${lane}`, type: "lane", position: { x: 0, y }, data: { label: lane, count: items.length }, draggable: false, selectable: false, focusable: false });
    items.forEach((it, i) => {
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      out.push({ id: it.id, type: it.type, position: at(it.id, col * (assetW + gap), y + laneH + row * (h + gap)), data: { name: it.name }, deletable: false });
    });
    y += laneH + Math.ceil(items.length / COLS) * (h + gap) + 26;
  }
  const assetsW = COLS * (assetW + gap) - gap;
  // Canvas tự do (chưa nhập kịch bản): không dựng khung tài sản và clip rỗng
  if (!clips.length && !assets.length && !voices.length) return out;
  out.unshift({
    id: "f:assets", type: "frame", position: { x: -22, y: -58 }, data: { label: `Tài sản và giọng · ${title}` },
    style: { width: assetsW + 44, height: Math.max(y, 200) + 66 }, draggable: false, selectable: false, focusable: false, zIndex: -1,
  });

  const cx = assetsW + 230;
  const clipsH = Math.max(1, clips.length) * (clipH + clipGap) - clipGap;
  // Tập chưa có clip nào thì không dựng khung Clip rỗng (clip tự tạo nằm ngoài khung)
  if (clips.length) out.unshift({
    id: "f:clips", type: "frame", position: { x: cx - 22, y: -58 }, data: { label: `Clip · ${title}` },
    style: { width: clipW + 44, height: clipsH + 82 }, draggable: false, selectable: false, focusable: false, zIndex: -1,
  });
  clips.forEach((c, i) => out.push({ id: clipNodeId(c.id), type: "clip", position: at(clipNodeId(c.id), cx, i * (clipH + clipGap) + 10), data: { id: c.id }, deletable: false }));
  return out;
}

/** Cạnh: tài sản, giọng, ảnh, audio → clip (không còn tự nối khung cuối clip trước: muốn dùng thì chụp khung hình rồi nối tay). `open` là clip đang mở: cạnh của nó nổi lên, còn lại mờ đi. */
export function buildEdges(views: ClipView[], names: Map<string, NameInfo>, open: string | null): Edge[] {
  const edges: Edge[] = [];
  views.forEach((v) => {
    const focus = open === v.clip.id;
    const dim = open !== null && !focus;
    for (const n of v.refs) {
      const info = names.get(n);
      if (!info) continue;
      const approved = info.kind === "voice" ? false : info.asset?.image && info.asset.status === "Đã duyệt";
      edges.push({
        id: `e:${n}>${v.clip.id}`,
        source: info.nodeId,
        sourceHandle: "out",
        target: clipNodeId(v.clip.id),
        targetHandle: "in",
        animated: focus,
        style: {
          stroke: focus ? "var(--accent)" : approved ? "color-mix(in srgb, var(--ok) 55%, var(--subtle))" : "color-mix(in srgb, var(--subtle) 70%, transparent)",
          strokeWidth: focus ? 2.2 : 1.4,
          strokeDasharray: approved ? undefined : "5 5",
          opacity: focus ? 1 : dim ? 0.1 : 0.4,
        },
      });
    }
  });
  return edges;
}
