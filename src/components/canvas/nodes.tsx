"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Check, Download, Eye, Film, ImagePlus, Layers, Loader2, Mic, Pencil, Scissors, Send, Sparkles, Trash2, TriangleAlert, Type } from "lucide-react";
import { memo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useToast } from "@/components/Toast";
import { downloadText, downloadUrl, extOf } from "@/lib/download";
import { Badge, Btn } from "@/components/ui";
import { useAssetThumb, useAssetUrl } from "@/lib/assetImages";
import { DIM } from "@/lib/canvasGraph";
import type { Asset } from "@/lib/domain";
import { usd } from "@/lib/ark";
import { useCanvas } from "./ctx";

const handleCls = "!h-2.5 !w-2.5 !border-2 !border-surface !bg-accent";

const statusTone = { "Đã duyệt": "text-ok", "Chờ duyệt": "text-warn", "Cần tạo lại": "text-err", "Chưa tạo": "text-subtle" } as const;
const statusDot = { "Đã duyệt": "bg-ok", "Chờ duyệt": "bg-warn", "Cần tạo lại": "bg-err", "Chưa tạo": "bg-subtle" } as const;

function Thumb({ image, name, className = "" }: { image: NonNullable<Asset["image"]>; name: string; className?: string }) {
  const url = useAssetThumb(image.key, 360);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={name} decoding="async" className={`h-full w-full object-cover ${className}`} draggable={false} /> : <div className="shimmer h-full w-full bg-surface-3" aria-label="Đang tải ảnh" />;
}

/** Xem ảnh phóng to. Dựng ngoài canvas (portal) vì canvas có transform làm "fixed" bị lệch. Esc hoặc bấm ra ngoài để đóng. */
function Zoom({ url, name, onClose }: { url: string; name: string; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-label={`Xem ảnh ${name}`} onClick={onClose} className="fixed inset-0 z-[200] grid cursor-zoom-out place-items-center bg-black/80 p-6">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={name} onClick={(e) => e.stopPropagation()} className="max-h-[90vh] max-w-[92vw] cursor-default rounded-lg object-contain shadow-2xl" />
      <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-md bg-black/60 px-3 py-1 font-mono text-[12px] text-white">{name} · Esc để đóng</div>
    </div>,
    document.body,
  );
}

/** Nút tải xuống nằm ở góc node, hiện khi rê chuột vào */
function DlBtn({ onClick, title = "Tải xuống", className = "" }: { onClick: () => void; title?: string; className?: string }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      title={title}
      aria-label={title}
      className={`nodrag nopan grid h-6 w-6 place-items-center rounded-md bg-black/65 text-white opacity-0 backdrop-blur transition hover:bg-black/80 group-hover:opacity-100 ${className}`}
    >
      <Download size={12} />
    </button>
  );
}

function useDownload() {
  const toast = useToast();
  return async (url: string, name: string) => {
    const ok = await downloadUrl(url, name);
    if (!ok) toast({ title: "Đã mở file ở tab mới", desc: "Máy chủ lưu trữ không cho tải trực tiếp, hãy lưu file từ tab vừa mở.", tone: "error" });
  };
}

function DelBtn({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={(e) => { e.stopPropagation(); onClick(); }} title="Xóa node" aria-label="Xóa node" className="nodrag nopan grid h-6 w-6 place-items-center rounded-md bg-black/65 text-white opacity-0 backdrop-blur transition hover:bg-err group-hover:opacity-100">
      <Trash2 size={12} />
    </button>
  );
}

/** Tên tham chiếu bấm để đổi (cho ảnh chụp màn hình đặt sai tên so với kịch bản) */
function NameEdit({ name }: { name: string }) {
  const { rename } = useCanvas();
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState(name);
  const [bad, setBad] = useState(false);
  const commit = () => {
    const next = v.trim();
    if (next === name) { setEdit(false); return; }
    const why = rename(name, next);
    if (why) setBad(true);
    else setEdit(false);
  };
  if (!edit) {
    return (
      <div className="flex items-center gap-1">
        <button
          onDoubleClick={(e) => { e.stopPropagation(); setV(name); setBad(false); setEdit(true); }}
          onClick={(e) => e.stopPropagation()}
          className="nodrag nopan min-w-0 flex-1 truncate text-left font-mono text-[11.5px] font-semibold"
          title={`${name}. Bấm đúp hoặc bấm bút để đổi tên`}
        >{name}</button>
        <button onClick={(e) => { e.stopPropagation(); setV(name); setBad(false); setEdit(true); }} title="Đổi tên tham chiếu" aria-label="Đổi tên tham chiếu" className="nodrag nopan grid h-4 w-4 shrink-0 place-items-center rounded text-subtle opacity-0 transition hover:text-accent group-hover:opacity-100">
          <Pencil size={10} />
        </button>
      </div>
    );
  }
  return (
    <input
      autoFocus
      value={v}
      onChange={(e) => { setV(e.target.value); setBad(false); }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") commit(); if (e.key === "Escape") setEdit(false); }}
      onBlur={() => (bad ? setEdit(false) : commit())}
      onClick={(e) => e.stopPropagation()}
      aria-label="Tên tham chiếu mới"
      spellCheck={false}
      className={`nodrag nopan nowheel w-full rounded border bg-surface-2 px-1 py-0.5 font-mono text-[11.5px] font-semibold outline-none ${bad ? "border-err" : "border-accent"}`}
    />
  );
}

/* ---------- Tài sản ---------- */
export const AssetNode = memo(function AssetNode({ data, selected }: NodeProps) {
  return <AssetCard name={(data as { name: string }).name} selected={selected} />;
});

/** Ảnh bạn tự tạo (tải lên hoặc chụp từ video): coi như tài sản ảnh bình thường */
export const CImageNode = memo(function CImageNode({ data, selected }: NodeProps) {
  const { custom } = useCanvas();
  const c = custom.get((data as { id: string }).id);
  return c ? <AssetCard name={c.name} selected={selected} /> : null;
});

function AssetCard({ name, selected = false }: { name: string; selected?: boolean }) {
  const { names, open, related, pickImage, approve, busy, removeCustom, genImage, aiImage, dropTarget, variantOf, genNames } = useCanvas();
  const dl = useDownload();
  const info = names.get(name);
  const a = info?.asset;
  const imgUrl = useAssetUrl(a?.image?.key);
  const [zoom, setZoom] = useState(false);
  if (!a) return null;
  const mine = info?.custom;
  const dim = open !== null && !related.has(name);
  const focus = open !== null && related.has(name);
  const gen = genNames.has(name);
  const loading = busy === name || gen;
  const drop = dropTarget === name && !mine;
  return (
    <div
      className={`group relative rounded-xl border bg-surface shadow-[0_1px_2px_rgb(52_34_14/0.08)] transition ${drop ? "scale-[1.04] border-accent ring-4 ring-accent/40" : selected ? "border-accent bg-accent/10 ring-2 ring-accent shadow-[0_0_0_4px_color-mix(in_srgb,var(--accent)_22%,transparent)]" : focus ? "border-accent ring-2 ring-accent/30" : "border-line-strong"} ${dim ? "opacity-35" : ""}`}
      style={{ width: DIM.assetW }}
    >
      <Handle type="source" position={Position.Right} id="out" className={handleCls} />
      <div className="relative m-1.5 h-[132px] overflow-hidden rounded-lg bg-surface-2">
        {a.image ? (
          <>
            {/* Bấm vào ảnh là chọn node (Shift để chọn nhiều) hoặc kéo đi; muốn phóng to thì bấm icon mắt */}
            <div className="h-full w-full">
              <Thumb image={a.image} name={a.name} />
            </div>
            {gen && (
              <div className="absolute inset-0 grid place-items-center bg-black/60 text-center text-[11.5px] font-medium text-white backdrop-blur-[1px]">
                <span className="flex flex-col items-center gap-1.5"><Loader2 size={20} className="animate-spin" />Đang tạo lại…</span>
              </div>
            )}
            {zoom && imgUrl && <Zoom url={imgUrl} name={a.name} onClose={() => setZoom(false)} />}
            <div className="nodrag nopan absolute inset-x-2 bottom-2 flex gap-1 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100">
              <button
                onClick={(e) => { e.stopPropagation(); if (imgUrl) setZoom(true); }}
                title="Xem ảnh"
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-black/65 py-1 text-[11px] font-medium text-white backdrop-blur transition hover:bg-black/80"
              >
                <Eye size={13} />
              </button>
              {a.prompt && (
                <button
                  onClick={(e) => { e.stopPropagation(); genImage(a.name); }}
                  disabled={gen}
                  title="Tạo lại bằng Seedream (tốn tiền)"
                  aria-label="Tạo lại ảnh"
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-black/65 py-1 text-[11px] font-medium text-white backdrop-blur transition hover:bg-black/80 disabled:opacity-50"
                >
                  <Sparkles size={13} />
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); variantOf(a.name); }}
                title="Tạo ảnh khác từ ảnh này (BytePlus, tốn tiền)"
                aria-label="Tạo ảnh khác từ ảnh này"
                className="inline-flex items-center justify-center rounded-md bg-black/65 px-2 py-1 text-white backdrop-blur transition hover:bg-accent"
              >
                <Layers size={12} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); pickImage(a.name); }}
                title="Đổi ảnh"
                aria-label="Đổi ảnh"
                className="inline-flex items-center justify-center rounded-md bg-black/65 px-2 py-1 text-white backdrop-blur transition hover:bg-black/80"
              >
                <ImagePlus size={12} />
              </button>
            </div>
            {imgUrl && <DlBtn className="absolute right-1.5 top-1.5" onClick={() => dl(imgUrl, `${a.name}.${extOf(a.image?.fileName, "png")}`)} />}
          </>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); pickImage(a.name); }}
            disabled={loading}
            className="nodrag nopan flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong text-[11.5px] text-muted transition hover:border-accent hover:text-accent"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            {gen ? "Seedream đang tạo ảnh…" : loading ? "Đang tải..." : "Tải ảnh lên"}
            {a.prompt && !loading && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => { e.stopPropagation(); if (!gen) genImage(a.name); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !gen) { e.stopPropagation(); genImage(a.name); } }}
                className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-ink hover:brightness-110"
              >
                <Sparkles size={11} /> Tạo ảnh
              </span>
            )}
            {!a.prompt && !loading && !mine && (
              <span
                role="button"
                tabIndex={0}
                title="Agent viết prompt ảnh từ kịch bản, rồi hỏi xác nhận trước khi Seedream vẽ (tốn tiền)"
                onClick={(e) => { e.stopPropagation(); aiImage(a.name); }}
                onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); aiImage(a.name); } }}
                className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-ink hover:brightness-110"
              >
                <Sparkles size={11} /> AI tạo ảnh
              </span>
            )}
          </button>
        )}
      </div>
      {mine && <DelBtn onClick={() => removeCustom(mine.id)} />}
      <div className="px-2.5 pb-2.5">
        <NameEdit name={a.name} />
        <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px]">
          <span className={`inline-flex items-center gap-1 ${statusTone[a.status]}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${statusDot[a.status]}`} />
            {a.status}
          </span>
          {a.status === "Chờ duyệt" && a.image ? (
            <button onClick={(e) => { e.stopPropagation(); approve(a.name); }} className="nodrag nopan inline-flex items-center gap-0.5 rounded-md bg-ok/10 px-1.5 py-0.5 font-medium text-ok transition hover:bg-ok/20">
              <Check size={11} /> Duyệt
            </button>
          ) : (
            <span className="truncate text-subtle" title={mine?.from}>{mine?.from ? mine.from : a.usedIn ? a.usedIn : "chưa dùng"}</span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Giọng ---------- */
export const VoiceNode = memo(function VoiceNode({ data, selected }: NodeProps) {
  return <VoiceCard name={(data as { name: string }).name} selected={selected} />;
});

export const CAudioNode = memo(function CAudioNode({ data }: NodeProps) {
  const { custom } = useCanvas();
  const c = custom.get((data as { id: string }).id);
  return c ? <VoiceCard name={c.name} /> : null;
});

function VoiceCard({ name, selected = false }: { name: string; selected?: boolean }) {
  const { names, open, related, pickAudio, trimAudio, removeCustom, busy, dropTarget } = useCanvas();
  const dl = useDownload();
  const info = names.get(name);
  const v = info?.voice;
  const url = useAssetUrl(v?.file?.key);
  if (!v) return null;
  const mine = info?.custom;
  const dim = open !== null && !related.has(name);
  const focus = open !== null && related.has(name);
  const drop = dropTarget === name && !mine;
  return (
    <div
      className={`relative rounded-xl border bg-surface p-2.5 shadow-[0_1px_2px_rgb(52_34_14/0.08)] transition ${drop ? "scale-[1.04] border-accent ring-4 ring-accent/40" : selected ? "border-accent bg-accent/10 ring-2 ring-accent" : focus ? "border-accent ring-2 ring-accent/30" : "border-line-strong"} ${dim ? "opacity-35" : ""}`}
      style={mine ? { width: DIM.assetW + 40 } : { width: DIM.assetW, minHeight: DIM.voiceH }}
    >
      <Handle type="source" position={Position.Right} id="out" className={handleCls} />
      <div className="group flex items-center gap-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent"><Mic size={16} /></span>
        <div className="min-w-0 flex-1">
          <NameEdit name={v.name} />
          <div className="text-[11px] text-muted">{mine ? "Audio tự tải lên" : `Giọng của ${v.who}`}</div>
        </div>
        {url && v.file && <button onClick={(e) => { e.stopPropagation(); void dl(url, `${v.name}.${extOf(v.file?.fileName, "wav")}`); }} title="Tải xuống" aria-label="Tải xuống" className="nodrag nopan grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted transition hover:bg-surface-3 hover:text-accent"><Download size={13} /></button>}
        {v.file && <button onClick={(e) => { e.stopPropagation(); trimAudio(v.name); }} title="Cắt ngắn audio" aria-label="Cắt ngắn audio" className="nodrag nopan grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted transition hover:bg-surface-3 hover:text-accent"><Scissors size={13} /></button>}
        {v.file && <button onClick={(e) => { e.stopPropagation(); pickAudio(v.name); }} title="Đổi file audio" aria-label="Đổi file audio" className="nodrag nopan grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted transition hover:bg-surface-3 hover:text-accent"><Pencil size={12} /></button>}
        {mine && <button onClick={(e) => { e.stopPropagation(); removeCustom(mine.id); }} title="Xóa node" aria-label="Xóa node" className="nodrag nopan grid h-6 w-6 shrink-0 place-items-center rounded-md text-muted transition hover:bg-err/10 hover:text-err"><Trash2 size={13} /></button>}
      </div>
      {!mine && <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-subtle">{v.desc || "Chưa có mô tả giọng."}</p>}
      {url && <audio controls src={url} preload="metadata" className="nodrag nopan mt-2 h-8 w-full" />}
      {!v.file && (
        <button onClick={(e) => { e.stopPropagation(); pickAudio(v.name); }} disabled={busy === v.name} className="nodrag nopan mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong py-2 text-[11.5px] text-muted transition hover:border-accent hover:text-accent">
          {busy === v.name ? <Loader2 size={14} className="animate-spin" /> : <Mic size={14} />}{busy === v.name ? "Đang tải..." : "Tải audio lên"}
        </button>
      )}
      <div className={`mt-1.5 inline-flex items-center gap-1 text-[11px] ${v.file ? "text-ok" : "text-subtle"}`}><span className={`h-1.5 w-1.5 rounded-full ${v.file ? "bg-ok" : "bg-subtle"}`} /> {v.file ? "Đã có audio" : "Chưa có file audio"}</div>
    </div>
  );
}

/* ---------- Văn bản tự tạo ---------- */
export const CTextNode = memo(function CTextNode({ data }: NodeProps) {
  const { custom, setText, removeCustom } = useCanvas();
  const c = custom.get((data as { id: string }).id);
  if (!c) return null;
  return (
    <div className="group relative w-[260px] rounded-xl border border-line-strong bg-surface p-2.5 shadow-[0_1px_2px_rgb(52_34_14/0.08)]">
      <div className="flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-accent/10 text-accent"><Type size={14} /></span>
        <span className="flex-1 text-[12px] font-semibold">Văn bản</span>
        <button onClick={() => downloadText(c.text ?? "", `${c.id}.txt`)} title="Tải xuống (.txt)" aria-label="Tải xuống" className="nodrag nopan grid h-6 w-6 place-items-center rounded-md text-muted transition hover:bg-surface-3 hover:text-accent"><Download size={13} /></button>
        <button onClick={() => removeCustom(c.id)} title="Xóa node" aria-label="Xóa node" className="nodrag nopan grid h-6 w-6 place-items-center rounded-md text-muted transition hover:bg-err/10 hover:text-err"><Trash2 size={13} /></button>
      </div>
      <textarea
        value={c.text ?? ""}
        onChange={(e) => setText(c.id, e.target.value)}
        onKeyDown={(e) => e.stopPropagation()}
        placeholder="Ghi chú, câu thoại, ý tưởng... Copy rồi dán vào prompt của clip."
        rows={6}
        className="nodrag nopan nowheel mt-2 w-full resize-y rounded-lg border border-line bg-surface-2 px-2.5 py-2 text-[12px] leading-relaxed outline-none transition placeholder:text-subtle focus:border-accent"
      />
      <div className="mt-1 text-right font-mono text-[10.5px] text-subtle">{(c.text ?? "").length.toLocaleString("vi-VN")} ký tự</div>
    </div>
  );
});

/* ---------- Clip ---------- */
const clipTone = { "Thành công": "ok", "Bị chặn": "err", "Lỗi": "err", "Đang chạy": "info", "Sẵn sàng": "info", "Nháp": "idle" } as const;

function MiniRef({ name }: { name: string }) {
  const { names } = useCanvas();
  const info = names.get(name);
  const url = useAssetThumb(info?.asset?.image?.key, 96);
  const voice = info?.kind === "voice";
  return (
    <span className="-ml-1.5 grid h-[22px] w-[22px] shrink-0 place-items-center overflow-hidden rounded-full border-2 border-surface bg-surface-3 text-[9px] font-semibold text-muted first:ml-0" title={name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={name} decoding="async" className="h-full w-full object-cover" draggable={false} /> : voice ? <Mic size={11} /> : name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export const ClipNode = memo(function ClipNode({ data }: NodeProps) {
  const { views, open, openClip, send, removeCustom } = useCanvas();
  const dl = useDownload();
  const id = (data as { id: string }).id;
  const v = views.get(id);
  if (!v) return null;
  const c = v.clip;
  const selected = open === id;
  const first = v.text.trim().replace(/\s+/g, " ");
  const why = v.blockers[0];
  return (
    <div
      onClick={() => openClip(id)}
      className={`relative cursor-pointer rounded-2xl border bg-surface shadow-[0_6px_20px_-12px_rgb(52_34_14/0.35)] transition ${selected ? "border-accent ring-2 ring-accent/35" : "border-line-strong hover:border-accent/50"}`}
      style={{ width: DIM.clipW, minHeight: DIM.clipH - 24 }}
    >
      <Handle type="target" position={Position.Left} id="in" className={handleCls} />

      <div className="flex items-center justify-between gap-2 px-3.5 pt-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[15px] font-bold tracking-tight">{c.id}</span>
          <Badge tone={clipTone[c.status]}>{c.status}</Badge>
        </div>
        <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
          {c.free ? `${v.opts.dur ?? c.dur}s · tự tạo` : `${c.dur}s · ${c.shots} shot`}
          {c.free && <button onClick={(e) => { e.stopPropagation(); removeCustom(id); }} title="Xóa node" aria-label="Xóa node" className="nodrag nopan grid h-5 w-5 place-items-center rounded text-subtle transition hover:bg-err/10 hover:text-err"><Trash2 size={12} /></button>}
        </span>
      </div>

      <div className="flex gap-3 px-3.5 py-2.5">
        <div className={`group relative h-[112px] w-[64px] shrink-0 overflow-hidden rounded-lg ${c.run?.videoUrl ? "border border-line-strong bg-black" : "grid place-items-center border border-dashed border-line-strong bg-surface-2 text-center text-[9.5px] leading-tight text-subtle"}`}>
          {c.run?.videoUrl ? (
            <>
              <video src={c.run.videoUrl} muted loop autoPlay playsInline preload="metadata" className="h-full w-full object-cover" />
              {c.run.draft && <span className="absolute inset-x-0 bottom-0 bg-black/70 text-center text-[8.5px] font-medium text-white">THỬ</span>}
              <DlBtn className="absolute bottom-1 right-1 !h-6 !w-6 !opacity-100" title="Tải video" onClick={() => dl(c.run!.videoUrl!, `${c.id}_V${c.run!.version}.mp4`)} />
            </>
          ) : c.run?.status === "running" ? (
            <span className="px-1"><Loader2 size={16} className="mx-auto mb-0.5 animate-spin text-accent" />{Math.round(c.run.progress * 100)}%</span>
          ) : (
            <span><Film size={15} className="mx-auto mb-0.5" />Chưa có video</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-0.5 flex items-center justify-between text-[10.5px] font-medium uppercase tracking-wide text-subtle">
            <span>Mô tả shot</span>
            <span className="font-mono normal-case">{v.chars.toLocaleString("vi-VN")} ký tự</span>
          </div>
          <p className={`line-clamp-4 text-[12px] leading-snug ${first ? "text-muted" : "italic text-subtle"}`}>
            {first || (c.free ? "Chưa có prompt. Mở để dán hoặc gõ prompt, gõ @Tên để nối tài sản." : "Chưa có prompt. Mở để soạn, hoặc nhập từ file xlsx của skill dựng phim.")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 px-3.5 pb-2">
        <div className="flex">{v.refs.slice(0, 7).map((n) => <MiniRef key={n} name={n} />)}</div>
        <span className="text-[11.5px] text-muted">{v.refs.length ? `${v.refs.length} tham chiếu${v.refs.length > 7 ? ` (+${v.refs.length - 7})` : ""}` : "Chưa có tham chiếu"}</span>
      </div>

      {c.run?.status === "running" ? (
        <div className="mx-3.5 mb-2.5 rounded-lg bg-accent/10 px-2 py-1.5 text-[11.5px] text-accent">
          <div className="flex items-center justify-between"><span>Đang tạo V{c.run.version}{c.run.simulated ? " (mô phỏng)" : " (BytePlus)"}…</span><span className="font-mono">{Math.round(c.run.progress * 100)}%</span></div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-accent/20"><div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${c.run.progress * 100}%` }} /></div>
        </div>
      ) : (
        <div className={`mx-3.5 mb-2.5 flex items-start gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] leading-snug ${v.ready || c.run ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}>
          {v.ready || c.run ? <Check size={13} className="mt-px shrink-0" /> : <TriangleAlert size={13} className="mt-px shrink-0" />}
          <span className="line-clamp-2">
            {!v.ready
              ? <>{why}{v.blockers.length > 1 ? ` (+${v.blockers.length - 1})` : ""}</>
              : c.run
                ? c.run.status === "failed"
                  ? `V${c.run.version} ${/SensitiveContent/.test(c.run.error?.code ?? "") ? "bị chặn kiểm duyệt" : "lỗi"}, tạo lại được`
                  : `Đã tạo V${c.run.version}${c.run.simulated ? " (mô phỏng)" : ""}${c.run.draft ? ", bản thử 480p" : c.run.fullConfirmed ? ", khung cuối đã xác nhận" : ", chờ xác nhận khung cuối"}`
                : "Sẵn sàng tạo clip"}
          </span>
        </div>
      )}

      <div className="nodrag nopan flex items-center gap-2 border-t border-line px-3 py-2">
        <Btn size="sm" icon={Pencil} onClick={(e) => { e.stopPropagation(); openClip(id); }}>Soạn prompt</Btn>
        <Btn size="sm" variant="primary" icon={Send} disabled={!v.ready} title={v.ready ? "" : v.blockers.join("\n")} onClick={(e) => { e.stopPropagation(); send(id); }} className="ml-auto">
          Tạo clip
        </Btn>
        <span className="text-[11px] font-medium text-muted" title="Ước tính theo thông số đang chọn">≈ {usd(v.cost)}</span>
      </div>
    </div>
  );
});

/* ---------- Nhãn nhóm và khung ---------- */
export const LaneNode = memo(function LaneNode({ data }: NodeProps) {
  const d = data as { label: string; count: number };
  return (
    <div className="pointer-events-none flex items-center gap-2 text-[12px] font-semibold text-muted" style={{ width: DIM.assetW * 4 + DIM.gap * 3 }}>
      <span className="uppercase tracking-wider">{d.label}</span>
      <span className="rounded-full bg-surface-3 px-1.5 py-px text-[10.5px] font-medium text-subtle">{d.count}</span>
      <span className="h-px flex-1 bg-line-strong" />
    </div>
  );
});

export const FrameNode = memo(function FrameNode({ data }: NodeProps) {
  return (
    <div className="pointer-events-none h-full w-full rounded-3xl border border-dashed border-line-strong bg-surface/45">
      <div className="px-5 pt-3 text-[12.5px] font-semibold text-muted">{(data as { label: string }).label}</div>
    </div>
  );
});

export const nodeTypes = { asset: AssetNode, voice: VoiceNode, clip: ClipNode, lane: LaneNode, frame: FrameNode, cimage: CImageNode, caudio: CAudioNode, ctext: CTextNode };
