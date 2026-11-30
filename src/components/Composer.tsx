"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AlertOctagon, AlertTriangle, AtSign, ChevronDown, CircleCheck, Clock, Film, FlaskConical, Info, Layers, Music2, RectangleVertical, Save, Send, Sparkles, Volume2, VolumeX, Wallet, X } from "lucide-react";
import { Badge, Btn, Poster } from "./ui";
import Hint from "./Hint";
import { SHOT_COLORS } from "@/lib/palette";
import type { HelpKey } from "@/lib/help";
import { LIMITS, type Clip } from "@/lib/domain";
import { useEpisode } from "@/lib/episode";
import { useWorkspace } from "@/lib/workspace";
import type { Shot } from "@/lib/shots";
import { useProject } from "@/lib/store";
import {
  ARK_MODELS, DURATION_AUTO, MODEL_LIST, MODES, PROMPT_WORDS_RECOMMENDED, RATIOS, RATIO_LABEL, costOf, tokensOf, usd,
  type Mode, type ModelId, type Ratio, type Resolution,
} from "@/lib/ark";

const fmt = (n: number) => n.toLocaleString("vi-VN");
const SPENT_SO_FAR = 0; // tổng đã tiêu: sẽ cộng từ token thật của các lần chạy khi nối backend
const usd4 = (n: number) => `$${n.toFixed(4).replace(".", ",")}`;

type Opt = { name: string; kind: "ref" | "audio" };

/** Mọi thông số của lần gửi, để trang gọi API (hoặc backend) dùng đúng giá trị người dùng đã chọn. */
export type SendOpts = {
  draft: boolean;
  model: ModelId;
  mode: Mode;
  resolution: Resolution;
  ratio: Ratio;
  /** giây, hoặc -1 = model tự chọn */
  duration: number;
  format: "mp4" | "mov";
  generateAudio: boolean;
};

type Props = {
  clip: Clip;
  shots: Shot[];
  text: string;
  onText: (v: string) => void;
  total: number;
  words: number;
  over: boolean;
  parent?: Clip;
  parentLocked: boolean;
  nextV: number;
  dirtyCount: number;
  onSend: (opts: SendOpts) => void;
  onLight: () => void;
  onSave: () => void;
};

/** Khung soạn một clip: shot → mô tả có @ tham chiếu → thanh thông số theo ModelArk → một nút chính. */
export default function Composer({ clip, shots, text, onText, total, words, over, parent, parentLocked, nextV, dirtyCount, onSend, onLight, onSave }: Props) {
  const { frames } = useProject();
  const { project } = useWorkspace();
  const { assets } = useEpisode();
  const [modelId, setModelId] = useState<ModelId>("2.5");
  const [res, setRes] = useState<Resolution>("720p");
  const [audio, setAudio] = useState(true);
  const [draftOn, setDraftOn] = useState(false);
  const [mode, setMode] = useState<Mode>("omni");
  const [durSel, setDurSel] = useState<number>(clip.dur); // -1 = tự động
  const [ratio, setRatio] = useState<Ratio>((RATIOS as readonly string[]).includes(project.ratio) ? (project.ratio as Ratio) : "9:16");
  const [formatSel, setFormatSel] = useState<"mp4" | "mov">("mp4");
  const [confirming, setConfirming] = useState(false);
  const [full, setFull] = useState(false);
  const [menu, setMenu] = useState<{ q: string; at: number } | null>(null);
  const [hi, setHi] = useState(0);
  const ta = useRef<HTMLTextAreaElement>(null);

  const model = ARK_MODELS[modelId];
  // Chế độ thử (draft) chỉ có ở Seedance 2.5 và chỉ chạy 480p, tính phí theo giá 480p
  const draft = draftOn && modelId === "2.5";
  const finalRes: Resolution = model.resolutions.includes(res) ? res : "720p";
  const resolution: Resolution = draft ? "480p" : finalRes;

  const options: Opt[] = useMemo(
    () => [...clip.refs.map((name) => ({ name, kind: "ref" as const })), ...clip.audio.map((name) => ({ name, kind: "audio" as const }))],
    [clip],
  );
  const matches = menu ? options.filter((o) => o.name.toLowerCase().includes(menu.q.toLowerCase())) : [];
  const used = options.filter((o) => text.includes("@" + o.name));

  const errors = clip.checks.filter((c) => c.level === "ERROR");
  const warns = clip.checks.filter((c) => c.level === "WARN");
  // Tự động (smart time) và tỉ lệ tự động: chưa biết trước, ước tính theo độ dài kịch bản và tỉ lệ của dự án
  const durAuto = durSel === DURATION_AUTO;
  const durCost = durAuto ? clip.dur : durSel;
  const ratioCost = ratio === "adaptive" ? project.ratio : ratio;
  const tokens = tokensOf(durCost, resolution, ratioCost);
  const cost = costOf(modelId, resolution, ratioCost, durCost);
  const finalCost = costOf(modelId, finalRes, ratioCost, durCost);

  // Ảnh và audio thật sự được gửi theo chế độ đã chọn
  const sentRefs = mode === "omni" ? clip.refs : mode === "first" ? clip.refs.slice(0, 1) : mode === "first_last" ? clip.refs.slice(0, 2) : [];
  const sentAudio = mode === "omni" ? clip.audio : [];
  const format: "mp4" | "mov" = modelId === "2.0" ? "mp4" : formatSel;
  const durOptions = [DURATION_AUTO, ...Array.from({ length: model.dur[1] - model.dur[0] + 1 }, (_, i) => model.dur[0] + i)];
  const approved = (s: Shot) => frames.some((f) => f.id === `${s.id}-e` && f.approved);

  /* ----- Kiểm theo giới hạn của ModelArk: chặn gửi ----- */
  const spec: string[] = [];
  if (sentRefs.length > model.maxImages) spec.push(`${sentRefs.length} ảnh tham chiếu, ${model.label} nhận tối đa ${model.maxImages}.`);
  if (sentAudio.length > model.maxAudio) spec.push(`${sentAudio.length} audio tham chiếu, ${model.label} nhận tối đa ${model.maxAudio}.`);
  if (!durAuto && (durSel < model.dur[0] || durSel > model.dur[1])) spec.push(`${model.label} chỉ nhận ${model.dur[0]}–${model.dur[1]} giây, đang chọn ${durSel}s.`);
  if (mode === "omni" && !model.audioOnly && sentRefs.length === 0) spec.push(`${model.label} ở chế độ Omni reference cần ít nhất một ảnh hoặc video tham chiếu.`);
  if (mode === "first" && clip.refs.length < 1) spec.push("Chế độ khung đầu cần ít nhất một ảnh tham chiếu.");
  if (mode === "first_last" && clip.refs.length < 2) spec.push("Chế độ khung đầu và cuối cần ít nhất hai ảnh tham chiếu.");
  if ((mode === "first" || mode === "first_last") && modelId !== "2.0" && ratio !== "adaptive") spec.push("Chế độ khung đầu của Seedance 2.5 chỉ nhận tỉ lệ Tự động. Đổi tỉ lệ sang Tự động.");
  if (formatSel === "mov" && modelId === "2.0") spec.push("Định dạng MOV chỉ có ở Seedance 2.5.");
  const durMismatch = !durAuto && durSel !== clip.dur;

  /* Ảnh nhân vật tải lên trực tiếp có thể bị chặn nếu là mặt người thật */
  const risky = clip.refs.filter((r) => assets.some((a) => a.name === r && a.type === "Nhân vật" && a.src === "upload"));
  const wordsOver = words > PROMPT_WORDS_RECOMMENDED;
  const emptyPrompt = total === 0;
  const anyNote = emptyPrompt || errors.length > 0 || warns.length > 0 || over || parentLocked || spec.length > 0 || wordsOver || risky.length > 0 || durMismatch;

  const detect = (value: string, caret: number) => {
    const m = /@([\w\-.]*)$/.exec(value.slice(0, caret));
    setMenu(m ? { q: m[1], at: caret - m[0].length } : null);
    setHi(0);
  };

  const pick = (o: Opt) => {
    const el = ta.current;
    if (!el || !menu) return;
    const caret = el.selectionStart;
    const next = text.slice(0, menu.at) + "@" + o.name + " " + text.slice(caret);
    onText(next);
    setMenu(null);
    const pos = menu.at + o.name.length + 2;
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(pos, pos); });
  };

  const insertAt = () => {
    const el = ta.current;
    if (!el) return;
    const caret = el.selectionStart;
    const next = text.slice(0, caret) + "@" + text.slice(caret);
    onText(next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(caret + 1, caret + 1); detect(next, caret + 1); });
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!menu || matches.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => (h + 1) % matches.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => (h - 1 + matches.length) % matches.length); }
    else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(matches[hi]); }
    else if (e.key === "Escape") { setMenu(null); }
  };

  /* ----- Nút chính theo trạng thái ----- */
  const blocked = emptyPrompt || over || errors.length > 0 || spec.length > 0;
  const primary = (() => {
    if (clip.status === "Đang chạy") return <Btn variant="primary" disabled icon={Clock}>Đang chạy…</Btn>;
    if (parentLocked && parent) return <Link href={`/clip/confirm?clip=${parent.id}`}><Btn variant="primary" icon={CircleCheck}>Duyệt khung cuối {parent.id} trước</Btn></Link>;
    if (clip.status === "Bị chặn") return <Btn variant="primary" icon={Sparkles} onClick={onLight}>Tạo bản nhẹ V{nextV}</Btn>;
    if (clip.status === "Thành công") return <Link href={`/clip/confirm?clip=${clip.id}`}><Btn variant="primary" icon={CircleCheck}>Duyệt khung cuối</Btn></Link>;
    if (blocked) return <Btn variant="primary" disabled icon={AlertOctagon}>{emptyPrompt ? "Soạn prompt trước" : over ? "Vượt giới hạn ký tự" : spec.length ? "Sửa thông số trước" : `Sửa ${errors.length} lỗi trước`}</Btn>;
    return <Btn variant="primary" icon={draft ? FlaskConical : Send} onClick={() => setConfirming(true)}>{draft ? "Tạo bản thử" : "Tạo clip"}</Btn>;
  })();

  /* ----- Bản xem trước request gửi BytePlus ----- */
  const body = {
    model: model.apiId,
    content: [
      { type: "text", text: `(prompt 12 khối, ${fmt(total)} ký tự)` },
      ...sentRefs.slice(0, 4).map((r, i) => ({
        type: "image_url", image_url: { url: `asset://${r}` },
        role: mode === "omni" ? "reference_image" : mode === "first" || i === 0 ? "first_frame" : "last_frame",
      })),
      ...(sentRefs.length > 4 ? [`… +${sentRefs.length - 4} ảnh`] : []),
      ...sentAudio.map((a) => ({ type: "audio_url", audio_url: { url: `https://…/${a}.mp3` }, role: "reference_audio" })),
    ],
    ratio,
    resolution,
    duration: durSel,
    ...(format === "mov" ? { output_format: "mov" } : {}),
    generate_audio: audio,
    return_last_frame: true,
    ...(draft ? { draft: true } : {}),
    watermark: false,
    callback_url: "https://<tên miền tool>/api/seedance/callback",
  };

  return (
    <div className="space-y-5">
      {/* 1. Các shot */}
      <div>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="flex items-center gap-1.5 text-[14px] font-semibold">Shot trong clip <span className="font-normal text-subtle">· {shots.length}/5</span><Hint k="c.shots" /></h2>
          <Link href={`/clip/edit?clip=${clip.id}&view=shots`} className="text-xs text-accent hover:underline">Xem chi tiết từng shot</Link>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {shots.map((s, i) => {
            const col = SHOT_COLORS[i % 5];
            const ok = approved(s);
            return (
              <div
                key={s.id}
                className="reveal w-[188px] shrink-0 rounded-xl border bg-surface p-3"
                style={{ borderColor: `color-mix(in srgb, ${col} 40%, transparent)`, "--i": i + 1 } as React.CSSProperties}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold" style={{ color: col }}>S{s.n} · {s.size}</span>
                  <span className="font-mono text-[10.5px] text-muted">{s.start.toFixed(1)}–{s.end.toFixed(1)}s</span>
                </div>
                <p className="mt-1.5 line-clamp-2 min-h-[34px] text-[12.5px] leading-snug text-muted">{s.action}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                  <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-ok" : "bg-subtle"}`} />
                  <span className={ok ? "text-ok" : "text-subtle"}>{ok ? "Khung cuối đã duyệt" : "Chưa có khung cuối"}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Khung soạn */}
      <div className="surface relative rounded-2xl p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-[13px] font-medium">Mô tả các shot <span className="font-normal text-subtle">· khối TIMELINE, tiếng Anh</span><Hint k="c.describe" /></span>
          <button onClick={insertAt} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted transition hover:bg-surface-3 hover:text-fg" title="Chèn tham chiếu">
            <AtSign size={13} /> Gọi tham chiếu
          </button>
        </div>

        <textarea
          ref={ta}
          value={text}
          spellCheck={false}
          rows={8}
          onChange={(e) => { onText(e.target.value); detect(e.target.value, e.target.selectionStart); }}
          onKeyDown={onKey}
          onClick={(e) => detect(text, e.currentTarget.selectionStart)}
          placeholder="Mô tả từng shot. Gõ @ để gọi nhân vật, bối cảnh, khung cuối clip trước…"
          className="w-full resize-y rounded-xl border border-line-strong bg-bg/60 p-3.5 font-mono text-[12.5px] leading-[1.7] outline-none focus:border-accent"
        />

        {menu && matches.length > 0 && (
          <ul role="listbox" className="palette-in absolute left-4 right-4 z-30 mt-1 max-h-[240px] overflow-y-auto rounded-xl border border-line-strong bg-surface p-1.5 shadow-[0_24px_60px_-20px_rgb(10_12_24/0.5)] sm:right-auto sm:w-[340px]">
            {matches.map((o, i) => (
              <li key={o.name}>
                <button
                  role="option"
                  aria-selected={i === hi}
                  onMouseDown={(e) => { e.preventDefault(); pick(o); }}
                  onMouseEnter={() => setHi(i)}
                  className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${i === hi ? "bg-accent/12" : ""}`}
                >
                  {o.kind === "audio" ? <span className="flex h-9 w-9 items-center justify-center rounded-md bg-surface-3"><Music2 size={15} className="text-accent" /></span> : <Poster name={o.name} ratio="1:1" className="w-9" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[12.5px] font-medium">{o.name}</span>
                    <span className="block text-[11px] text-subtle">{o.kind === "audio" ? "Giọng tham chiếu" : o.name.startsWith("KhungCuoi") ? "Khung cuối clip trước" : (assets.find((a) => a.name === o.name)?.type ?? "Tham chiếu")}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* Chip tham chiếu đang dùng */}
        <div className="mt-3 flex min-h-7 flex-wrap items-center gap-1.5">
          {used.length === 0 && <span className="text-xs text-subtle">Chưa gọi tham chiếu nào trong mô tả. Mặc định đính kèm {clip.refs.length} ảnh theo gói của clip.</span>}
          {used.map((o) => (
            <span key={o.name} className="inline-flex items-center gap-1.5 rounded-full bg-accent/12 py-0.5 pl-1 pr-2 font-mono text-[11.5px] text-accent ring-1 ring-inset ring-accent/25">
              {o.kind === "audio" ? <Music2 size={12} className="ml-1" /> : <Poster name={o.name} ratio="1:1" className="w-4 rounded-full" />}
              @{o.name}
              <button onClick={() => onText(text.split("@" + o.name + " ").join("").split("@" + o.name).join(""))} aria-label={`Bỏ ${o.name}`} className="opacity-60 hover:opacity-100"><X size={11} /></button>
            </span>
          ))}
        </div>

        {/* 3. Thanh thông số (theo ModelArk) + nút chính */}
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <WithHint k="c.model">
          <Select
            icon={Film}
            label={model.label}
            title="Model"
            value={modelId}
            onChange={(v) => setModelId(v)}
            options={MODEL_LIST.map((m) => ({ value: m.key, label: m.label, sub: m.note, right: `$${String(m.price["720p"]).replace(".", ",")}/M` }))}
          />
          </WithHint>
          <WithHint k="c.omni">
            <Select
              icon={Layers}
              label={MODES.find((m) => m.value === mode)!.label}
              title="Chế độ đầu vào"
              value={mode}
              onChange={(v) => setMode(v)}
              options={MODES.map((m) => ({ value: m.value, label: m.label, sub: m.sub }))}
            />
          </WithHint>
          <WithHint k="c.duration">
            <Select
              icon={Clock}
              label={durAuto ? "Tự động" : `${durSel}s`}
              title="Thời lượng"
              value={String(durSel)}
              onChange={(v) => setDurSel(Number(v))}
              options={durOptions.map((d) => ({
                value: String(d),
                label: d === DURATION_AUTO ? "Tự động (model chọn)" : `${d} giây`,
                sub: d === clip.dur ? "Theo kịch bản" : undefined,
                right: d === DURATION_AUTO ? undefined : usd(costOf(modelId, resolution, ratioCost, d)),
              }))}
            />
          </WithHint>
          <WithHint k="c.ratio">
            <Select
              icon={RectangleVertical}
              label={RATIO_LABEL[ratio]}
              title="Tỉ lệ khung"
              value={ratio}
              onChange={(v) => setRatio(v)}
              options={RATIOS.map((r) => ({ value: r, label: RATIO_LABEL[r], sub: r === project.ratio ? "Theo dự án" : r === "adaptive" ? "Theo ảnh khung đầu" : undefined }))}
            />
          </WithHint>
          <WithHint k="c.format">
            <Select
              label={format.toUpperCase()}
              title="Định dạng video"
              value={formatSel}
              onChange={(v) => setFormatSel(v)}
              options={[{ value: "mp4", label: "MP4" }, { value: "mov", label: "MOV", sub: "Chỉ Seedance 2.5" }]}
            />
          </WithHint>
          <WithHint k="c.resolution">{draft ? (
            <Chip icon={FlaskConical} label="480p (thử)" title="Chế độ thử chỉ chạy 480p" />
          ) : (
            <Select
              label={resolution}
              title="Độ phân giải"
              value={resolution}
              onChange={(v) => setRes(v)}
              options={model.resolutions.map((r) => ({ value: r, label: r, right: usd(costOf(modelId, r, project.ratio, clip.dur)) }))}
            />
          )}</WithHint>
          <WithHint k="c.draft"><button
            onClick={() => setDraftOn((d) => !d)}
            aria-pressed={draft}
            disabled={modelId !== "2.5"}
            title={modelId === "2.5" ? "Draft: chạy thử 480p để duyệt ý tưởng trước khi chạy bản chính" : "Chế độ thử chỉ có ở Seedance 2.5"}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${draft ? "border-accent/40 bg-accent/10 text-accent" : "border-line bg-surface-2 text-muted hover:border-accent"}`}
          >
            <FlaskConical size={13} /> Chế độ thử
          </button></WithHint>
          <WithHint k="c.audio"><button
            onClick={() => setAudio((a) => !a)}
            aria-pressed={audio}
            title="generate_audio: tự sinh âm thanh và thoại"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition ${audio ? "border-accent/40 bg-accent/10 text-accent" : "border-line bg-surface-2 text-muted"}`}
          >
            {audio ? <Volume2 size={13} /> : <VolumeX size={13} />} Âm thanh
          </button></WithHint>

          <div className="ml-auto flex items-center gap-3">
            <div className="text-right leading-tight" title={`${fmt(tokens)} token × $${(model.price[resolution] ?? 0).toFixed(2).replace(".", ",")} mỗi triệu`}>
              <div className="flex items-center justify-end gap-1.5 text-[13px] font-semibold tabular-nums"><Wallet size={13} className="text-subtle" /> ≈ {usd(cost)}<Hint k="c.cost" size={13} /></div>
              <div className="text-[11px] text-subtle">{fmt(tokens)} token{draft ? ` · bản chính ${usd(finalCost)} ở ${finalRes}` : ""}</div>
            </div>
            {dirtyCount > 0 && <Btn size="sm" icon={Save} onClick={onSave}>Lưu V{nextV}</Btn>}
            {primary}
          </div>
        </div>
      </div>

      {/* 4. Cảnh báo ngay tại khung soạn */}
      {anyNote && (
        <ul className="space-y-1.5">
          {emptyPrompt && <Note tone="warn" text="Chưa có prompt. Gõ mô tả các shot ở trên, hoặc mở tab Prompt để soạn đủ 12 khối, rồi mới gửi được." />}
          {parentLocked && parent && <Note tone="err" text={`Khung cuối thật của ${parent.id} chưa được xác nhận. Clip này nối từ đó nên chưa gửi được.`} />}
          {over && <Note tone="err" text={`Tổng ${fmt(total)} ký tự, vượt giới hạn ${fmt(LIMITS.charLimit)}. Cắt theo Phụ lục A, không cắt Lighting, HARD RULES, CAST RULES.`} />}
          {spec.map((t) => <Note key={t} tone="err" code="ARK" text={t} />)}
          {errors.map((k, i) => <Note key={"e" + i} tone="err" code={k.code} text={k.msg} where={k.where} />)}
          {durMismatch && <Note tone="warn" code="ARK" text={`Thời lượng gửi ${durSel}s khác timeline trong kịch bản (kết thúc ở ${clip.dur}s). Prompt có mốc giây cố định, đổi độ dài có thể làm lệch các cú cắt.`} />}
          {wordsOver && <Note tone="warn" code="ARK" text={`Prompt khoảng ${fmt(words)} từ. BytePlus khuyến nghị tối đa ${fmt(PROMPT_WORDS_RECOMMENDED)} từ tiếng Anh, dài hơn model có thể bỏ sót chi tiết.`} />}
          {risky.map((r) => <Note key={r} tone="warn" code="ARK" text={`${r} là ảnh tải lên trực tiếp. Nếu giống mặt người thật, BytePlus sẽ chặn (PrivacyInformation). Dùng ảnh do model tạo hoặc asset:// đã cấp phép.`} />)}
          {warns.map((k, i) => <Note key={"w" + i} tone="warn" code={k.code} text={k.msg} where={k.where} />)}
        </ul>
      )}
      {!anyNote && (
        <div className="flex items-center gap-2 px-1 text-[13px] text-muted"><CircleCheck size={15} className="text-ok" /> Bộ kiểm và giới hạn của ModelArk đều đạt. Sẵn sàng gửi.</div>
      )}

      {/* 5. Prompt đầy đủ và request: đóng sẵn */}
      <div className="surface rounded-xl">
        <div className="flex items-center">
        <button onClick={() => setFull((o) => !o)} aria-expanded={full} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left">
          <span className="flex-1 text-[13.5px] font-medium">Prompt đầy đủ và request <span className="font-normal text-subtle">· 12 khối</span></span>
          <span className={`hidden font-mono text-xs tabular-nums sm:inline ${wordsOver ? "text-warn" : "text-muted"}`}>{fmt(words)} từ</span>
          <span className={`font-mono text-xs tabular-nums ${over ? "text-err" : total > LIMITS.charTarget ? "text-warn" : "text-muted"}`}>{fmt(total)} / {fmt(LIMITS.charLimit)}</span>
          <div className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-surface-3 sm:block"><div className={`h-full rounded-full ${over ? "bg-err" : total > LIMITS.charTarget ? "bg-warn" : "bg-accent"}`} style={{ width: `${Math.min(100, (total / LIMITS.charLimit) * 100)}%` }} /></div>
          <ChevronDown size={15} className={`text-subtle transition ${full ? "rotate-180" : ""}`} />
        </button>
        <Hint k="c.fullPrompt" className="mr-4" />
        </div>
        <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${full ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <div className="space-y-3 border-t border-line px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/clip/edit?clip=${clip.id}&view=prompt`}><Btn size="sm">Sửa từng khối</Btn></Link>
                <Link href={`/clip/versions?clip=${clip.id}`}><Btn size="sm">Phiên bản và so sánh</Btn></Link>
                <Badge tone="idle" dot={false}>Mỗi lần gửi gắn với một phiên bản</Badge>
              </div>
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle"><Info size={12} /> Request gửi BytePlus (xem trước)</div>
                <pre className="max-h-[260px] overflow-auto rounded-lg border border-line bg-bg/60 p-3 font-mono text-[11.5px] leading-[1.6] text-fg/85">{`POST /api/v3/contents/generations/tasks\n${JSON.stringify(body, null, 2)}`}</pre>
                <p className="mt-1.5 text-[11.5px] text-subtle">return_last_frame luôn bật để lấy khung cuối cả clip. Khung cuối từng shot vẫn cắt từ video bằng FFmpeg.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
      <ConfirmSend
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onSend({ draft, model: modelId, mode, resolution, ratio, duration: durSel, format, generateAudio: audio });
        }}
        title={draft ? "Xác nhận tạo bản thử" : `Xác nhận tạo ${clip.id}`}
        rows={[
          ["Model", model.label],
          ["Chế độ", MODES.find((m) => m.value === mode)!.label],
          ["Tỉ lệ", ratio === "adaptive" ? "Tự động (theo khung đầu)" : ratio],
          ["Độ phân giải", draft ? "480p (bản thử)" : resolution],
          ["Thời lượng", durAuto ? "Tự động (model chọn)" : `${durSel} giây`],
          ["Định dạng", format.toUpperCase()],
          ["Âm thanh", audio ? "Bật" : "Tắt"],
          ["Tham chiếu", `${sentRefs.length} ảnh, ${sentAudio.length} audio`],
          ["Số video tạo", "1"],
        ]}
        tokens={tokens}
        cost={cost}
        spent={SPENT_SO_FAR}
        note={[
          durAuto ? `Độ dài do model chọn nên chưa biết trước. Ước tính theo ${clip.dur} giây.` : "",
          ratio === "adaptive" ? `Tỉ lệ tự động nên ước tính theo ${project.ratio}.` : "",
          draft ? `Bản chính sau đó ≈ ${usd4(finalCost)} ở ${finalRes}, tính riêng.` : "",
        ].filter(Boolean).join(" ") || undefined}
      />
    </div>
  );
}

/** Hộp xác nhận trước khi gửi: đủ thông số, token, tiền ước tính và tổng đã tiêu. */
function ConfirmSend({ open, onClose, onConfirm, title, rows, tokens, cost, spent, note }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string;
  rows: [string, string][]; tokens: number; cost: number; spent: number; note?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="overlay-in fixed inset-0 z-[80] flex items-start justify-center bg-[rgb(10_12_24/0.45)] px-4 pt-[12vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-label="Xác nhận tạo clip"
        onMouseDown={(e) => e.stopPropagation()}
        className="palette-in w-full max-w-[440px] rounded-2xl border border-line-strong bg-surface p-5 shadow-[0_40px_90px_-30px_rgb(10_12_24/0.6)]"
      >
        <h3 className="text-[16px] font-semibold">{title}</h3>
        <p className="mt-1 text-[13px] text-muted">Kiểm lại thông số. Lần gửi này tốn tiền thật.</p>

        <dl className="mt-4 divide-y divide-line rounded-xl border border-line bg-surface-2/60 text-[13px]">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between px-3.5 py-2">
              <dt className="text-muted">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-3.5">
          <div className="flex items-baseline justify-between">
            <span className="text-[12.5px] text-muted">Ước tính</span>
            <span className="font-mono text-[15px] font-semibold tabular-nums">{fmt(tokens)} token / {usd4(cost)}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between text-[12.5px]">
            <span className="text-muted">Tổng đã tiêu</span>
            <span className="tabular-nums">{usd(spent)} → {usd(spent + cost)} sau lần này</span>
          </div>
          {note && <p className="mt-2 text-[12px] text-muted">{note}</p>}
          <p className="mt-2 text-[11.5px] text-subtle">Số thật lấy từ token API trả về sau khi chạy xong. Video bị kiểm duyệt chặn không bị tính tiền.</p>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <Btn onClick={onClose}>Hủy</Btn>
          <Btn variant="primary" icon={Send} autoFocus onClick={onConfirm}>Xác nhận và gửi</Btn>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function WithHint({ k, children }: { k: HelpKey; children: React.ReactNode }) {
  return <div className="flex items-center gap-0.5">{children}<Hint k={k} size={13} /></div>;
}

function Chip({ icon: Icon, label, title }: { icon: React.ComponentType<{ size?: number; className?: string }>; label: string; title?: string }) {
  return (
    <span title={title} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 text-[12.5px] font-medium text-muted">
      <Icon size={13} className="text-subtle" /> {label}
    </span>
  );
}

type SelOpt<T extends string> = { value: T; label: string; sub?: string; right?: string };

/** Chip có danh sách chọn mở lên trên */
function Select<T extends string>({ icon: Icon, label, title, value, onChange, options }: {
  icon?: React.ComponentType<{ size?: number; className?: string }>; label: string; title: string; value: T; onChange: (v: T) => void; options: SelOpt<T>[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={title}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line-strong bg-surface-2 px-2.5 text-[12.5px] font-medium transition hover:border-accent"
      >
        {Icon && <Icon size={13} className="text-subtle" />}
        {label} <ChevronDown size={13} className={`text-subtle transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onMouseDown={() => setOpen(false)} />
          <ul role="listbox" aria-label={title} className="palette-in absolute bottom-10 left-0 z-40 max-h-[320px] w-[270px] overflow-y-auto rounded-xl border border-line-strong bg-surface p-1 shadow-[0_24px_60px_-20px_rgb(10_12_24/0.5)]">
            {options.map((o) => (
              <li key={o.value}>
                <button
                  role="option"
                  aria-selected={o.value === value}
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left ${o.value === value ? "bg-accent/12 text-accent" : "hover:bg-surface-2"}`}
                >
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{o.label}</span>
                    {o.sub && <span className="block text-[11px] text-subtle">{o.sub}</span>}
                  </span>
                  {o.right && <span className="shrink-0 text-[11px] text-subtle">{o.right}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Note({ tone, text, code, where }: { tone: "err" | "warn"; text: string; code?: string; where?: string }) {
  const Ico = tone === "err" ? AlertOctagon : AlertTriangle;
  return (
    <li className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-[13px] ${tone === "err" ? "border-err/30 bg-err/5" : "border-warn/30 bg-warn/5"}`}>
      <Ico size={15} className={`mt-0.5 shrink-0 ${tone === "err" ? "text-err" : "text-warn"}`} />
      <span className="flex-1">{text}</span>
      {code && <Badge tone={tone}>{code}</Badge>}
      {where && <span className="hidden font-mono text-[11px] text-subtle sm:inline">{where}</span>}
    </li>
  );
}
