"use client";

import Link from "next/link";
import { AtSign, Check, Download, FlaskConical, History, Music, Replace, Scissors, ExternalLink, Link2, Loader2, Mic, Save, Send, Sparkles, TriangleAlert, Undo2, X } from "lucide-react";
import { downloadUrl } from "@/lib/download";
import { useMemo, useRef, useState } from "react";
import { Badge, Btn } from "@/components/ui";
import { useAssetUrl } from "@/lib/assetImages";
import { ARK_MODELS, MODEL_LIST, usd, type ModelId, type Resolution } from "@/lib/ark";
import type { ClipView, NameInfo } from "@/lib/canvasGraph";
import type { ClipOpts } from "@/lib/canvasState";
import { BLOCKS, LIMITS, REFS_BLOCK } from "@/lib/domain";
import Hint from "@/components/Hint";

const sel = "h-8 w-full rounded-lg border border-line-strong bg-surface px-2 text-[13px] outline-none transition focus:border-accent";

function RefChip({ name, info, onInsert, onRemove }: { name: string; info: NameInfo; onInsert: () => void; onRemove: () => void }) {
  const url = useAssetUrl(info.asset?.image?.key);
  const a = info.asset;
  const ok = info.kind === "voice" ? !!info.voice?.file : a ? !!a.image && a.status === "Đã duyệt" : false;
  const state = info.kind === "voice" ? (info.voice?.file ? "Đã có audio" : "Chưa có audio") : !a?.image ? "Chưa có ảnh" : a.status;
  return (
    <div className="group flex items-center gap-2 rounded-lg border border-line bg-surface-2 py-1 pl-1 pr-1.5">
      <button onClick={onInsert} title={`Chèn @${name} vào mô tả`} className="flex min-w-0 flex-1 items-center gap-2 text-left">
        <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-3 text-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt={name} className="h-full w-full object-cover" /> : info.kind === "voice" ? <Mic size={14} /> : <span className="text-[10px] font-semibold">{name.slice(0, 2).toUpperCase()}</span>}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-mono text-[12px] font-semibold">{name}</span>
          <span className={`flex items-center gap-1 text-[11px] ${ok ? "text-ok" : "text-warn"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-ok" : "bg-warn"}`} />
            {state}
          </span>
        </span>
      </button>
      <button onClick={onRemove} title="Gỡ khỏi clip này" className="grid h-6 w-6 place-items-center rounded-md text-subtle opacity-0 transition hover:bg-err/10 hover:text-err group-hover:opacity-100">
        <X size={13} />
      </button>
    </div>
  );
}

/** Một gợi ý trong danh sách khi gõ @ */
function Cand({ name, info, active, onPick }: { name: string; info: NameInfo; active: boolean; onPick: () => void }) {
  const url = useAssetUrl(info.asset?.image?.key);
  const a = info.asset;
  const ok = info.kind === "voice" ? !!info.voice?.file : a ? !!a.image && a.status === "Đã duyệt" : false;
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onMouseDown={(e) => { e.preventDefault(); onPick(); }}
      className={`flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition ${active ? "bg-accent/10" : "hover:bg-surface-2"}`}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-md bg-surface-3 text-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : info.kind === "voice" ? <Mic size={13} /> : <span className="text-[9px] font-semibold">{name.slice(0, 2).toUpperCase()}</span>}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-[12.5px] font-semibold">{name}</span>
        <span className="block text-[11px] text-subtle">{info.lane}</span>
      </span>
      <span className={`inline-flex items-center gap-1 text-[11px] ${ok ? "text-ok" : "text-warn"}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${ok ? "bg-ok" : "bg-warn"}`} />
        {info.kind === "voice" ? (info.voice?.file ? "đã có audio" : "chưa có audio") : !a?.image ? "chưa có ảnh" : a.status}
      </span>
    </button>
  );
}

/** Xếp hạng gợi ý: tên bắt đầu bằng chữ đang gõ trước, rồi tới tên chứa chữ đó. */
function rank(names: Map<string, NameInfo>, q: string): string[] {
  const k = q.toLowerCase();
  const all = Array.from(names.keys());
  if (!k) return all.slice(0, 8);
  return [...all.filter((n) => n.toLowerCase().startsWith(k)), ...all.filter((n) => !n.toLowerCase().startsWith(k) && n.toLowerCase().includes(k))].slice(0, 8);
}

type Props = {
  view: ClipView;
  names: Map<string, NameInfo>;
  nextV: number;
  onClose: () => void;
  onDraft: (text: string | null) => void;
  onOpts: (o: Partial<ClipOpts>) => void;
  onLink: (name: string) => void;
  onUnlink: (name: string) => void;
  onSave: () => void;
  onSend: () => void;
  /** Đang chờ máy chủ nhận lệnh gửi (vài giây) */
  sending?: boolean;
  onConfirm: () => void;
  /** Render bản cuối 1080p từ bản thử đã xong (finalCost: giá ước tính) */
  onFinal: () => void;
  finalizing?: boolean;
  finalCost: number;
  onEdit: () => void;
  onAudio: () => void;
  onHistory: () => void;
  onReplace: () => void;
  /** Đoạn giữ lại sau khi cắt, nếu đã cắt */
  trim?: [number, number];
  /** Clip ngay trước đã có video: cho lấy ảnh cuối của nó làm bối cảnh */
  prev?: { id: string; linked: boolean; ready: boolean };
  onScene: (prevId: string) => void;
  scening?: boolean;
  /** Nhờ Agent viết prompt cho clip theo các tham chiếu đã chọn */
  onAi?: () => void;
  aiBusy?: boolean;
};

export default function ClipPanel({ view, names, nextV, onClose, onDraft, onOpts, onLink, onUnlink, onSave, onSend, sending, onConfirm, onFinal, finalizing, finalCost, onEdit, onAudio, onHistory, onReplace, trim, prev, onScene, scening, onAi, aiBusy }: Props) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const [mention, setMention] = useState<{ from: number; q: string } | null>(null);
  const [hi, setHi] = useState(0);
  const cands = useMemo(() => (mention ? rank(names, mention.q) : []), [mention, names]);
  const c = view.clip;
  const model = ARK_MODELS[view.opts.draft ? "2.5" : view.opts.model];
  const over = view.chars > LIMITS.charLimit;
  const pct = Math.min(100, (view.chars / LIMITS.charLimit) * 100);
  const have = BLOCKS.filter((b) => (view.blocks[b] ?? "").trim()).length;
  const free = Array.from(names.keys()).filter((n) => !view.refs.includes(n));
  const durOut = view.opts.dur !== null && view.opts.dur !== c.dur;

  /** Mở danh sách gợi ý nếu con trỏ đang ở sau một chữ bắt đầu bằng @ */
  const detect = (el: HTMLTextAreaElement) => {
    const pos = el.selectionStart;
    const m = /@([A-Za-z0-9_]*)$/.exec(el.value.slice(0, pos));
    setMention(m ? { from: pos - m[0].length, q: m[1] } : null);
    setHi(0);
  };

  const insert = (name: string) => {
    const el = ta.current;
    const add = name ? `@${name} ` : "@";
    const s = el?.selectionStart ?? view.text.length;
    const e = el?.selectionEnd ?? s;
    onDraft(view.text.slice(0, s) + add + view.text.slice(e));
    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      el.setSelectionRange(s + add.length, s + add.length);
      if (!name) detect(el);
    });
  };

  const pick = (name: string) => {
    const el = ta.current;
    if (!el || !mention) return;
    const caret = el.selectionStart;
    const add = `@${name} `;
    onDraft(view.text.slice(0, mention.from) + add + view.text.slice(caret));
    setMention(null);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(mention.from + add.length, mention.from + add.length); });
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!mention || !cands.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => (h + 1) % cands.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => (h - 1 + cands.length) % cands.length); }
    else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(cands[Math.min(hi, cands.length - 1)]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setMention(null); }
  };

  return (
    <aside className="absolute inset-y-0 right-0 z-20 flex w-[440px] max-w-[94%] flex-col border-l border-line-strong bg-surface shadow-[-24px_0_48px_-30px_rgb(0_0_0/0.45)]" aria-label={`Soạn clip ${c.id}`}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="font-mono text-[18px] font-bold tracking-tight">{c.id}</h2>
            <Badge tone={c.status === "Nháp" ? "idle" : "info"}>{c.status}</Badge>
            <Badge tone={c.risk === "Thấp" ? "ok" : c.risk === "Trung bình" ? "warn" : "err"}>Rủi ro {c.risk}</Badge>
          </div>
          <div className="mt-0.5 text-[12px] text-muted">{c.free ? `Clip tự tạo · ${view.opts.dur ?? c.dur} giây` : `Cảnh ${c.scene || "—"} · ${c.dur} giây · ${c.shots} shot`}</div>
        </div>
        <button onClick={onClose} aria-label="Đóng" className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-fg"><X size={17} /></button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* Kết quả lần chạy (mô phỏng) */}
        {c.run && (
          <section className="rounded-xl border border-line-strong bg-surface-2/70 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[13px] font-semibold">Kết quả · V{c.run.version} <span className="font-normal text-subtle">· {c.run.draft ? "bản thử 480p" : `${c.run.res}`}</span></h3>
              {c.run.simulated
                ? <span className="rounded-full bg-warn/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-warn">Mô phỏng</span>
                : <span className="rounded-full bg-ok/10 px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide text-ok">BytePlus thật</span>}
            </div>
            {c.run.status === "running" ? (
              <div>
                <div className="flex items-center gap-2 text-[12.5px] text-accent"><Loader2 size={14} className="animate-spin" /> Đang tạo… {Math.round(c.run.progress * 100)}%</div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${c.run.progress * 100}%` }} /></div>
              </div>
            ) : c.run.status === "failed" ? (
              <div className="rounded-lg bg-err/10 px-3 py-2.5 text-[12.5px] leading-snug text-err">
                <b className="font-semibold">{/SensitiveContent/.test(c.run.error?.code ?? "") ? "Bị chặn kiểm duyệt." : "Không thành công."}</b> {c.run.error?.message || "BytePlus không tạo được clip."}
                {c.run.error?.code && <span className="mt-1 block font-mono text-[11px] opacity-80">{c.run.error.code}</span>}
                <span className="mt-1 block text-[11.5px] text-muted">Không bị tính phí. Sửa prompt hoặc áp bản nhẹ rồi tạo lại.</span>
              </div>
            ) : (
              <>
                <video src={c.run.videoUrl ?? undefined} controls loop playsInline className="mx-auto max-h-[300px] rounded-lg bg-black" />
                <div className="mt-2 flex items-center gap-2">
                  <Btn size="sm" icon={Scissors} onClick={onEdit}>Từng khung, chụp, cắt đoạn</Btn>
                  <Btn size="sm" icon={Download} onClick={() => void downloadUrl(c.run!.videoUrl!, `${c.id}_V${c.run!.version}.mp4`)}>Tải video</Btn>
                  {trim && <span className="text-[11.5px] text-ok">Đã cắt: {trim[0].toFixed(1)}s đến {trim[1].toFixed(1)}s</span>}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <Btn size="sm" icon={Music} onClick={onAudio}>Tách audio</Btn>
                  <Btn size="sm" icon={History} onClick={onHistory}>Lịch sử</Btn>
                  <Btn size="sm" icon={Replace} onClick={onReplace}>Thay video</Btn>
                </div>
                <p className="mt-2 text-[11.5px] leading-snug text-subtle">{c.run.simulated ? <>Video giả để xem luồng, không gọi BytePlus và không tốn tiền. Chi phí ước tính theo bảng giá: {usd(c.run.cost)}.</> : <>Video thật do BytePlus tạo, đã lưu trên R2. Chi phí tính theo số token API trả về: {usd(c.run.cost)}.</>}</p>
                {c.run.fullConfirmed ? (
                  <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-ok/10 px-2.5 py-1.5 text-[12px] text-ok"><Check size={13} /> Khung cuối đã xác nhận.</p>
                ) : (
                  <>
                    {c.run.draft && !c.run.simulated && c.run.draftFinal && (
                      <div className="mt-2 rounded-lg border border-accent/30 bg-accent/5 px-2.5 py-2 text-[12px]">
                        <div className="flex items-center gap-1 font-medium">Bản thử 480p<Hint k="c.draftFinal" size={13} /></div>
                        {c.run.draftFinal.done
                          ? <p className="mt-1 text-subtle">Đã render bản cuối 1080p từ bản thử này.</p>
                          : <>
                              <p className="mt-1 text-subtle">Ưng rồi thì render bản cuối 1080p từ đúng bản thử này (nội dung giữ nguyên). Tốn thêm tiền theo giá 1080p.{c.run.draftFinal.expiresAt ? ` Dùng được đến ${new Date(c.run.draftFinal.expiresAt).toLocaleDateString("vi-VN")}.` : ""}</p>
                              <Btn variant="primary" size="sm" icon={finalizing ? Loader2 : Send} disabled={!!finalizing} className="mt-2 w-full" onClick={onFinal}>Render bản cuối 1080p · {usd(finalCost)}</Btn>
                            </>}
                      </div>
                    )}
                    {c.run.draft && (c.run.simulated || !c.run.draftFinal) && <p className="mt-2 rounded-lg bg-warn/10 px-2.5 py-1.5 text-[12px] text-warn">Đây là bản thử 480p. Xác nhận ở đây để đi tiếp và test luồng.</p>}
                    <Btn variant="primary" size="sm" icon={Check} className="mt-2.5 w-full" onClick={onConfirm}>{c.run.draft ? "Xác nhận khung cuối bản thử, mở clip kế" : "Xác nhận khung cuối, mở clip kế"}</Btn>
                  </>
                )}
              </>
            )}
          </section>
        )}

        {/* Tham chiếu */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold">Tham chiếu của clip <span className="font-normal text-subtle">· {view.refs.length}</span></h3>
            <label className="inline-flex items-center gap-1 text-[12px] text-muted">
              <Link2 size={13} />
              <select value="" onChange={(e) => e.target.value && onLink(e.target.value)} className="max-w-[150px] cursor-pointer rounded-md bg-transparent py-0.5 text-[12px] text-accent outline-none" aria-label="Nối thêm tham chiếu">
                <option value="">Nối thêm...</option>
                {free.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          {prev && (
            <div className="mb-2 rounded-lg border border-accent/30 bg-accent/5 px-3 py-2.5">
              <div className="flex items-center gap-1 text-[12.5px] font-semibold">Bắt nhịp theo clip trước ({prev.id})<Hint k="c.lastFrame" size={13} /></div>
              <p className="mt-0.5 text-[11.5px] leading-snug text-muted">Lấy khung cuối {prev.id} làm ảnh bối cảnh: model thấy ai đứng đâu, nền ra sao rồi tiếp từ đó. Ảnh nhân vật riêng lẻ không cho biết vị trí, nên các shot trung và rộng hay bị lệch.</p>
              <p className="mt-1.5 rounded-md bg-surface/70 px-2 py-1.5 text-[11.5px] leading-snug text-muted"><b className="font-semibold text-fg">Lưu ý:</b> tool lấy <b className="font-semibold text-fg">khung cuối gốc do BytePlus trả về</b>, không chụp lại từ video. Ảnh chụp lại từ video bị BytePlus coi là mặt người thật và chặn.</p>
              {!prev.ready && <p className="mt-1.5 rounded-md bg-warn/10 px-2 py-1.5 text-[11.5px] leading-snug text-warn"><b className="font-semibold">{prev.id} chưa tạo xong nên chưa có khung cuối.</b> Gửi song song bây giờ thì clip này không biết nhân vật đứng đâu, dễ lệch cảnh. Chờ {prev.id} xong, xác nhận khung cuối rồi mới gửi sẽ liền mạch hơn.</p>}
              <Btn size="sm" icon={scening ? Loader2 : Link2} disabled={!!scening || !prev.ready} onClick={() => onScene(prev.id)} className="mt-2">
                {scening ? "Đang lấy…" : prev.linked ? "Lấy lại khung cuối làm bối cảnh" : "Dùng khung cuối làm bối cảnh"}
              </Btn>
              {prev.linked && <span className="ml-2 text-[11.5px] text-ok">Đã nối</span>}
            </div>
          )}
          {view.refs.length ? (
            <div className="grid grid-cols-2 gap-1.5">
              {view.refs.map((n) => <RefChip key={n} name={n} info={names.get(n)!} onInsert={() => insert(n)} onRemove={() => onUnlink(n)} />)}
            </div>
          ) : <p className="rounded-lg border border-dashed border-line-strong px-3 py-3 text-[12.5px] text-subtle">Chưa nối tham chiếu nào. Gõ @Tên trong mô tả hoặc chọn “Nối thêm”.</p>}
          <p className="mt-1.5 text-[11.5px] text-subtle">Bấm một tham chiếu để chèn @Tên vào mô tả. Tool nối theo đúng tên tài sản, nên gõ @Tên cũng tự nối vào clip.</p>
        </section>

        {/* Mô tả shot */}
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold">{c.free || c.plain !== undefined ? "Prompt" : "Mô tả các shot"} <span className="font-normal text-subtle">{c.free || c.plain !== undefined ? "· dán hoặc gõ cả prompt, tiếng Anh" : "· khối Event Script, tiếng Anh"}</span></h3>
            <span className="flex items-center gap-1">
              {onAi && <button onClick={onAi} disabled={aiBusy} title="Agent viết prompt cho clip này theo các tham chiếu đã chọn, tự kiểm và tự sửa. Chỉ tốn tiền Claude, không gửi video." className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-2 py-0.5 text-[12px] font-medium text-accent transition hover:bg-accent/20 disabled:opacity-60">{aiBusy ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} {aiBusy ? "Agent đang viết…" : "AI viết"}</button>}
              <button onClick={() => insert("")} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] text-muted transition hover:bg-surface-3 hover:text-fg"><AtSign size={12} /> Gọi</button>
            </span>
          </div>
          <div className="relative">
          <textarea
            ref={ta}
            value={view.text}
            onChange={(e) => { onDraft(e.target.value); detect(e.target); }}
            onKeyDown={onKey}
            onKeyUp={(e) => { if ((e.key === "ArrowLeft" || e.key === "ArrowRight") || (!cands.length && e.key.startsWith("Arrow"))) detect(e.currentTarget); }}
            onClick={(e) => detect(e.currentTarget)}
            onBlur={() => setMention(null)}
            placeholder="Mô tả từng shot kèm mốc giây, ví dụ: 0-2s | Shot 1, wide shot of the bridge. Gõ @ để gọi nhân vật, bối cảnh..."
            rows={11}
            className="w-full resize-y rounded-xl border border-line-strong bg-surface-2 px-3 py-2.5 font-mono text-[12.5px] leading-relaxed outline-none transition placeholder:text-subtle focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
          {mention && cands.length > 0 && (
            <div role="listbox" aria-label="Gợi ý tham chiếu" className="absolute inset-x-1 top-full z-30 mt-1 max-h-[260px] overflow-y-auto rounded-xl border border-line-strong bg-surface py-1 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.5)]">
              <div className="px-2.5 pb-1 pt-0.5 text-[10.5px] font-medium uppercase tracking-wide text-subtle">Chọn tham chiếu · ↑↓ rồi Enter</div>
              {cands.map((n, i) => <Cand key={n} name={n} info={names.get(n)!} active={i === hi} onPick={() => pick(n)} />)}
            </div>
          )}
          {mention && cands.length === 0 && (
            <div className="absolute inset-x-1 top-full z-30 mt-1 rounded-xl border border-line-strong bg-surface px-3 py-2 text-[12px] text-muted shadow-lg">Không có tài sản nào tên “{mention.q}”.</div>
          )}
          </div>
          <div className="mt-2">
            <div className="mb-1 flex items-center justify-between text-[11.5px]">
              <span className="text-muted">{c.free || c.plain !== undefined ? "Prompt tự do" : `Prompt đầy đủ · ${have}/${BLOCKS.length} khối`} · {view.words.toLocaleString("vi-VN")} từ</span>
              <span className={`font-mono ${over ? "text-err" : "text-muted"}`}>{view.chars.toLocaleString("vi-VN")} / {LIMITS.charLimit.toLocaleString("vi-VN")}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-3"><div className={`h-full rounded-full ${over ? "bg-err" : view.chars > LIMITS.charTarget ? "bg-warn" : "bg-accent"}`} style={{ width: `${pct}%` }} /></div>
          </div>
        </section>

        {/* Khối REFERENCES tự ghép */}
        <details className="group rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-semibold">
            <span>Khối Reference Asset Roles <span className="font-normal text-subtle">· tự ghép theo tham chiếu đã nối</span></span>
            <span className="font-mono text-[11.5px] font-normal text-muted">{(view.blocks[REFS_BLOCK] ?? "").length.toLocaleString("vi-VN")} ký tự</span>
          </summary>
          {view.blocks[REFS_BLOCK] ? (
            <pre className="mt-2 max-h-[220px] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface px-3 py-2 font-mono text-[11.5px] leading-relaxed text-muted">{view.blocks[REFS_BLOCK]}</pre>
          ) : <p className="mt-2 text-[12px] text-subtle">Chưa nối tham chiếu nào nên chưa có khối này.</p>}
          <p className="mt-2 text-[11.5px] text-subtle">Nối thêm một tài sản thì tool thêm dòng <span className="font-mono">… maps to @Tên; use only …</span> của nó vào đây. Gỡ ra thì dòng đó mất. Các dòng có sẵn trong file của skill được giữ nguyên.</p>
        </details>

        {/* Thông số */}
        <section>
          <h3 className="mb-2 text-[13px] font-semibold">Thông số gửi</h3>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11.5px] text-muted">Model
              <select className={sel} value={view.opts.draft ? "2.5" : view.opts.model} onChange={(e) => { const m = e.target.value as ModelId; onOpts(m === "2.5" ? { model: m } : { model: m, draft: false }); }}>
                {MODEL_LIST.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
              </select>
            </label>
            <label className="text-[11.5px] text-muted">Độ phân giải
              <select className={sel} value={view.opts.res} disabled={view.opts.draft} onChange={(e) => onOpts({ res: e.target.value as Resolution })}>
                {(view.opts.draft ? (["480p"] as Resolution[]) : model.resolutions).map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </label>
            <label className="text-[11.5px] text-muted">Độ dài (giây)
              <input type="number" className={sel} min={1} max={model.dur[1]} value={view.opts.dur ?? c.dur} onChange={(e) => onOpts({ dur: Math.max(1, Math.min(model.dur[1], Math.round(Number(e.target.value)) || c.dur)) })} />
            </label>
            <label className="flex cursor-pointer items-end gap-2 pb-1.5 text-[12.5px]">
              <input type="checkbox" checked={view.opts.draft} onChange={(e) => onOpts(e.target.checked ? { draft: true, model: "2.5" } : { draft: false })} className="h-4 w-4 accent-[var(--accent)]" />
              <span className="inline-flex items-center gap-1"><FlaskConical size={13} className="text-accent" /> Bản thử (draft)<Hint k="c.draft" size={13} /></span>
            </label>
          </div>
          {view.opts.draft && <p className="mt-1.5 text-[11.5px] text-subtle">Bản thử chỉ có ở Seedance 2.5 và chỉ chạy 480p. Ưng bản thử thì bấm “Render bản cuối 1080p” ở phần Kết quả: bản cuối giữ đúng nội dung bản thử, tính tiền riêng.</p>}
          {(view.opts.dur ?? c.dur) < model.dur[0] && <p className="mt-1.5 text-[11.5px] text-warn">Dưới {model.dur[0]} giây: BytePlus đã từ chối 2 giây ở chế độ tham chiếu (Seedance 2.0 và 2.5), nên nhiều khả năng sẽ bị từ chối. Bị từ chối thì không tính tiền. Thử 3 giây nếu muốn kiểm tra.</p>}
          {durOut && <p className="mt-1.5 text-[11.5px] text-warn">Độ dài khác timeline trong kịch bản ({c.dur}s). Prompt có mốc giây cố định, đổi độ dài có thể làm lệch các cú cắt.</p>}
        </section>

        {/* Kiểm tra */}
        <section>
          <h3 className="mb-2 text-[13px] font-semibold">Kiểm tra trước khi gửi</h3>
          <ul className="space-y-1.5">
            {view.blockers.map((b) => <li key={b} className="flex items-start gap-1.5 rounded-lg bg-err/10 px-2.5 py-1.5 text-[12px] text-err"><TriangleAlert size={13} className="mt-px shrink-0" />{b}</li>)}
            {view.warnings.map((b) => <li key={b} className="flex items-start gap-1.5 rounded-lg bg-warn/10 px-2.5 py-1.5 text-[12px] text-warn"><TriangleAlert size={13} className="mt-px shrink-0" />{b}</li>)}
            {view.ready && <li className="flex items-center gap-1.5 rounded-lg bg-ok/10 px-2.5 py-1.5 text-[12px] text-ok"><Check size={13} />Đủ điều kiện gửi.</li>}
          </ul>
          {view.clip.checks.map((k) => <p key={k.msg} className="mt-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[11.5px] leading-snug text-muted"><b className="font-medium">{k.where}:</b> {k.msg}</p>)}
        </section>
      </div>

      <div className="flex items-center gap-2 border-t border-line bg-surface-2/60 px-5 py-3">
        {view.dirty ? (
          <>
            <Btn size="sm" icon={Undo2} variant="ghost" onClick={() => onDraft(null)}>Bỏ thay đổi</Btn>
            <Btn size="sm" icon={Save} onClick={onSave}>Lưu V{nextV}</Btn>
          </>
        ) : c.free || c.plain !== undefined ? (
          <span className="text-[12px] text-subtle">Prompt tự lưu trên canvas</span>
        ) : (
          <Link href={`/clip/edit?clip=${c.id}&view=prompt`} className="inline-flex items-center gap-1 text-[12.5px] text-muted transition hover:text-accent"><ExternalLink size={13} /> Soạn đủ 12 khối</Link>
        )}
        <Btn variant="primary" icon={sending ? Loader2 : view.opts.draft ? FlaskConical : Send} disabled={!view.ready || !!sending} onClick={onSend} className="ml-auto" title={view.ready ? "" : view.blockers.join("\n")}>
          {sending ? "Đang gửi lên BytePlus…" : `${view.opts.draft ? "Tạo bản thử" : "Tạo clip"} · ${usd(view.cost)}`}
        </Btn>
      </div>
    </aside>
  );
}
