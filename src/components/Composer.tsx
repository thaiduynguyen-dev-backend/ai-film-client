"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertOctagon, AlertTriangle, AtSign, ChevronDown, CircleCheck, Clock, Film, FlaskConical, Info, Music2, Save, Send, Sparkles, Wallet, X } from "lucide-react";
import { Badge, Btn, Poster } from "./ui";
import Hint from "./Hint";
import { SHOT_COLORS } from "@/lib/palette";
import type { HelpKey } from "@/lib/help";
import { LIMITS, type Clip } from "@/lib/domain";
import type { ClipOpts } from "@/lib/canvasState";
import { useEpisode } from "@/lib/episode";
import { useWorkspace } from "@/lib/workspace";
import type { Shot } from "@/lib/shots";
import { useProject } from "@/lib/store";
import {
  ARK_MODELS, MODEL_LIST, PROMPT_WORDS_RECOMMENDED, costOf, tokensOf, usd,
  type ModelId, type Resolution,
} from "@/lib/ark";

const fmt = (n: number) => n.toLocaleString("vi-VN");

type Opt = { name: string; kind: "ref" | "audio" };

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
  /** Thông số gửi dùng chung với Canvas: đổi ở đây thì Canvas cũng đổi theo */
  opts: ClipOpts;
  onOpts: (o: Partial<ClipOpts>) => void;
  onLight: () => void;
  onSave: () => void;
};

/** Khung soạn một clip: shot → mô tả có @ tham chiếu → thanh thông số theo ModelArk → một nút chính. */
export default function Composer({ clip, shots, text, onText, total, words, over, parent, parentLocked, nextV, dirtyCount, opts, onOpts, onLight, onSave }: Props) {
  const { frames } = useProject();
  const { project } = useWorkspace();
  const { assets } = useEpisode();
  // Model, độ phân giải, độ dài, chế độ thử: dùng chung với Canvas (đổi ở đâu cũng áp dụng cho cả hai)
  const modelId: ModelId = opts.model;
  const res: Resolution = opts.res;
  const draftOn = opts.draft;
  const durSel = opts.dur ?? clip.dur;
  const [full, setFull] = useState(false);
  const [showWarns, setShowWarns] = useState(false);
  const [menu, setMenu] = useState<{ q: string; at: number } | null>(null);
  const [hi, setHi] = useState(0);
  const ta = useRef<HTMLTextAreaElement>(null);

  const model = ARK_MODELS[modelId];
  // Bản thử (draft) chỉ có ở Seedance 2.5 và chỉ chạy 480p; bản cuối render sau từ đúng bản thử (1080p), tính tiền riêng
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
  // Tỉ lệ khung theo dự án; ảnh/audio gửi theo gói của clip (Omni reference); MP4 có âm thanh. Cố định, giống Canvas.
  const ratioCost = project.ratio;
  const tokens = tokensOf(durSel, resolution, ratioCost);
  const cost = costOf(modelId, resolution, ratioCost, durSel);
  const finalCost = costOf(modelId, finalRes, ratioCost, durSel);
  const sentRefs = clip.refs;
  const sentAudio = clip.audio;
  const durOptions = Array.from({ length: model.dur[1] - model.dur[0] + 1 }, (_, i) => model.dur[0] + i);
  const approved = (s: Shot) => frames.some((f) => f.id === `${s.id}-e` && f.approved);

  /* ----- Kiểm theo giới hạn của ModelArk: chặn gửi ----- */
  const spec: string[] = [];
  if (sentRefs.length > model.maxImages) spec.push(`${sentRefs.length} ảnh tham chiếu, ${model.label} nhận tối đa ${model.maxImages}.`);
  if (sentAudio.length > model.maxAudio) spec.push(`${sentAudio.length} audio tham chiếu, ${model.label} nhận tối đa ${model.maxAudio}.`);
  if (durSel < 1 || durSel > model.dur[1]) spec.push(`${model.label} chỉ nhận ${model.dur[0]}–${model.dur[1]} giây, đang chọn ${durSel}s.`);
  if (!model.audioOnly && sentRefs.length === 0) spec.push(`${model.label} cần ít nhất một ảnh hoặc video tham chiếu.`);
  const durMismatch = durSel !== clip.dur;

  /* Ảnh nhân vật tải lên trực tiếp có thể bị chặn nếu là mặt người thật */
  const risky = clip.refs.filter((r) => assets.some((a) => a.name === r && a.type === "Nhân vật" && a.src === "upload"));
  const wordsOver = words > PROMPT_WORDS_RECOMMENDED;
  const emptyPrompt = total === 0;
  const nWarn = (durMismatch ? 1 : 0) + (wordsOver ? 1 : 0) + risky.length + warns.length;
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
  const blocked = emptyPrompt || errors.length > 0 || spec.length > 0;
  const primary = (() => {
    if (clip.status === "Đang chạy") return <Btn variant="primary" disabled icon={Clock}>Đang chạy…</Btn>;
    if (parentLocked && parent) return <Link href={`/clip/confirm?clip=${parent.id}`}><Btn variant="primary" icon={CircleCheck}>Duyệt khung cuối {parent.id} trước</Btn></Link>;
    if (clip.status === "Bị chặn") return <Btn variant="primary" icon={Sparkles} onClick={onLight}>Tạo bản nhẹ V{nextV}</Btn>;
    if (clip.status === "Thành công") return <Link href={`/clip/confirm?clip=${clip.id}`}><Btn variant="primary" icon={CircleCheck}>Duyệt khung cuối</Btn></Link>;
    if (blocked) return <Btn variant="primary" disabled icon={AlertOctagon}>{emptyPrompt ? "Soạn prompt trước" : over ? "Vượt giới hạn ký tự" : spec.length ? "Sửa thông số trước" : `Sửa ${errors.length} lỗi trước`}</Btn>;
    // Bấm gửi nằm ở Canvas (chỗ có công tắc mô phỏng/gửi thật và hộp xác nhận tiền)
    return <Link href="/canvas"><Btn variant="primary" icon={draft ? FlaskConical : Send}>{draft ? "Tạo bản thử ở Canvas" : "Tạo clip ở Canvas"}</Btn></Link>;
  })();

  /* ----- Bản xem trước request gửi BytePlus ----- */
  const body = {
    model: model.apiId,
    content: [
      { type: "text", text: `(prompt 12 khối, ${fmt(total)} ký tự)` },
      ...sentRefs.slice(0, 4).map((r) => ({ type: "image_url", image_url: { url: `asset://${r}` }, role: "reference_image" })),
      ...(sentRefs.length > 4 ? [`… +${sentRefs.length - 4} ảnh`] : []),
      ...sentAudio.map((a) => ({ type: "audio_url", audio_url: { url: `https://…/${a}.mp3` }, role: "reference_audio" })),
    ],
    ratio: ratioCost,
    resolution,
    duration: durSel,
    generate_audio: true,
    return_last_frame: true,
    ...(draft ? { draft: true } : {}),
    watermark: false,
  };

  /* ----- Việc cần làm: nói thẳng đang ở bước nào và bấm gì tiếp ----- */
  const stage = clip.status === "Thành công" ? 3 : clip.status === "Đang chạy" ? 2 : 1;
  const STEPS = ["Soạn prompt", "Tạo clip", "Duyệt khung cuối", "Làm clip kế"];
  const todo = (() => {
    if (parentLocked && parent) return { tone: "warn", title: `Chưa làm được clip này: ${parent.id} chưa duyệt khung cuối`, text: `Clip này nối tiếp từ cuối ${parent.id}. Vào ${parent.id}, xem video, nếu ổn thì bấm Duyệt khung cuối.` };
    if (clip.status === "Đang chạy") return { tone: "info", title: "Clip đang được tạo", text: "Chờ xong rồi quay lại đây. Bạn có thể mở trang khác." };
    if (clip.status === "Thành công") return { tone: "ok", title: "Clip đã có video", text: "Bấm Xem video ở trên. Nếu ảnh cuối ổn, bấm Duyệt khung cuối để mở khoá clip kế. Bấm Duyệt không tốn tiền." };
    if (clip.status === "Bị chặn" || clip.status === "Lỗi") return { tone: "err", title: clip.status === "Bị chặn" ? "BytePlus chặn clip này (kiểm duyệt)" : "Tạo clip bị lỗi", text: "Không bị tính tiền. Sửa prompt cho nhẹ hơn rồi tạo lại." };
    if (blocked) return { tone: "err", title: "Chưa gửi được: còn lỗi cần sửa", text: "Các lỗi màu đỏ nằm ở cuối trang. Sửa xong nút Tạo clip sẽ sáng." };
    return { tone: "info", title: "Bước tiếp: tạo clip", text: "Đọc lại prompt bên dưới, chọn thông số, rồi bấm Tạo clip ở Canvas. Lần đầu nên tick Chế độ thử (480p, rẻ)." };
  })();

  return (
    <div className="space-y-5">
      {/* 0. Việc cần làm */}
      <div className={`rounded-2xl border p-4 ${todo.tone === "ok" ? "border-ok/30 bg-ok/5" : todo.tone === "err" ? "border-err/30 bg-err/5" : todo.tone === "warn" ? "border-warn/30 bg-warn/5" : "border-accent/30 bg-accent/5"}`}>
        <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]">
          {STEPS.map((t, i) => {
            const n = i + 1;
            const state = n < stage ? "done" : n === stage ? "now" : "next";
            return (
              <li key={t} className="flex items-center gap-1.5">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-semibold ${state === "done" ? "bg-ok text-white" : state === "now" ? "bg-accent text-white" : "bg-surface-3 text-subtle"}`}>{state === "done" ? "✓" : n}</span>
                <span className={state === "now" ? "font-semibold text-fg" : "text-muted"}>{t}</span>
                {n < STEPS.length && <span className="mx-1 text-subtle">›</span>}
              </li>
            );
          })}
        </ol>
        <p className="mt-2.5 text-[14px] font-semibold">{todo.title}</p>
        <p className="mt-0.5 text-[13px] text-muted">{todo.text}</p>
      </div>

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
          <span className="flex items-center gap-1.5 text-[13px] font-medium">Mô tả các shot <span className="font-normal text-subtle">· khối Event Script, tiếng Anh</span><Hint k="c.describe" /></span>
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
            onChange={(v) => onOpts({ model: v })}
            options={MODEL_LIST.map((m) => ({ value: m.key, label: m.label, sub: m.note, right: `$${String(m.price["720p"]).replace(".", ",")}/M` }))}
          />
          </WithHint>
          <WithHint k="c.duration">
            <Select
              icon={Clock}
              label={`${durSel}s`}
              title="Thời lượng"
              value={String(durSel)}
              onChange={(v) => onOpts({ dur: Number(v) })}
              options={durOptions.map((d) => ({
                value: String(d),
                label: `${d} giây`,
                sub: d === clip.dur ? "Theo kịch bản" : undefined,
                right: usd(costOf(modelId, resolution, ratioCost, d)),
              }))}
            />
          </WithHint>
          <WithHint k="c.resolution">{draft ? (
            <Chip icon={FlaskConical} label="480p (thử)" title="Chế độ thử chỉ chạy 480p" />
          ) : (
            <Select
              label={resolution}
              title="Độ phân giải"
              value={resolution}
              onChange={(v) => onOpts({ res: v })}
              options={model.resolutions.map((r) => ({ value: r, label: r, right: usd(costOf(modelId, r, project.ratio, clip.dur)) }))}
            />
          )}</WithHint>

          <WithHint k="c.draft"><button
            onClick={() => onOpts({ draft: !draftOn })}
            aria-pressed={draft}
            disabled={modelId !== "2.5"}
            title={modelId === "2.5" ? "Bản thử 480p, ưng thì render bản cuối 1080p từ chính nó" : "Bản thử chỉ có ở Seedance 2.5"}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${draft ? "border-accent/40 bg-accent/10 text-accent" : "border-line bg-surface-2 text-muted hover:border-accent"}`}
          >
            <FlaskConical size={13} /> Bản thử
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
        <p className="mt-2.5 text-[11.5px] text-subtle">Model, độ dài, độ phân giải và Bản thử ở đây dùng chung với Canvas. Mặc định còn lại: Omni reference, tỉ lệ {project.ratio} theo dự án, MP4, có âm thanh.</p>
      </div>

      {/* 4. Cảnh báo ngay tại khung soạn */}
      {anyNote && (
        <ul className="space-y-1.5">
          {emptyPrompt && <Note tone="warn" text="Chưa có prompt. Gõ mô tả các shot ở trên, hoặc mở tab Prompt để soạn đủ 12 khối, rồi mới gửi được." />}
          {parentLocked && parent && <Note tone="err" text={`Khung cuối thật của ${parent.id} chưa được xác nhận. Clip này nối từ đó nên chưa gửi được.`} />}
          {over && <Note tone="warn" text={`Tổng ${fmt(total)} ký tự, vượt mức khuyến nghị ${fmt(LIMITS.charLimit)} (vẫn gửi được). Nên rút gọn: prompt ngắn (khoảng 3.400 ký tự) cho khung đúng hơn prompt dài.`} />}
          {spec.map((t) => <Note key={t} tone="err" code="ARK" text={t} />)}
          {errors.map((k, i) => <Note key={"e" + i} tone="err" code={k.code} text={k.msg} where={k.where} />)}
          {nWarn > 0 && (
            <li>
              <button onClick={() => setShowWarns((o) => !o)} aria-expanded={showWarns} className="flex w-full items-center gap-2 rounded-lg border border-warn/30 bg-warn/5 px-3 py-2 text-left text-[13px]">
                <AlertTriangle size={15} className="shrink-0 text-warn" />
                <span className="flex-1">{nWarn} lưu ý (không chặn gửi). {showWarns ? "Bấm để thu gọn." : "Bấm để xem."}</span>
                <ChevronDown size={14} className={`text-subtle transition ${showWarns ? "rotate-180" : ""}`} />
              </button>
            </li>
          )}
          {showWarns && durMismatch && <Note tone="warn" code="ARK" text={`Thời lượng gửi ${durSel}s khác timeline trong kịch bản (kết thúc ở ${clip.dur}s). Prompt có mốc giây cố định, đổi độ dài có thể làm lệch các cú cắt.`} />}
          {showWarns && wordsOver && <Note tone="warn" code="ARK" text={`Prompt khoảng ${fmt(words)} từ. BytePlus khuyến nghị tối đa ${fmt(PROMPT_WORDS_RECOMMENDED)} từ tiếng Anh, dài hơn model có thể bỏ sót chi tiết.`} />}
          {showWarns && risky.map((r) => <Note key={r} tone="warn" code="ARK" text={`${r} là ảnh tải lên trực tiếp. Nếu giống mặt người thật, BytePlus sẽ chặn (PrivacyInformation). Dùng ảnh do model tạo hoặc asset:// đã cấp phép.`} />)}
          {showWarns && warns.map((k, i) => <Note key={"w" + i} tone="warn" code={k.code} text={k.msg} where={k.where} />)}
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
    </div>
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
