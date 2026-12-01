"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Check, Film, ImagePlus, Loader2, Mic, Pencil, Send, TriangleAlert } from "lucide-react";
import { memo } from "react";
import { Badge, Btn } from "@/components/ui";
import { useAssetUrl } from "@/lib/assetImages";
import { DIM } from "@/lib/canvasGraph";
import type { Asset } from "@/lib/domain";
import { usd } from "@/lib/ark";
import { useCanvas } from "./ctx";

const handleCls = "!h-2.5 !w-2.5 !border-2 !border-surface !bg-accent";

const statusTone = { "Đã duyệt": "text-ok", "Chờ duyệt": "text-warn", "Cần tạo lại": "text-err", "Chưa tạo": "text-subtle" } as const;
const statusDot = { "Đã duyệt": "bg-ok", "Chờ duyệt": "bg-warn", "Cần tạo lại": "bg-err", "Chưa tạo": "bg-subtle" } as const;

function Thumb({ image, name, className = "" }: { image: NonNullable<Asset["image"]>; name: string; className?: string }) {
  const url = useAssetUrl(image.key);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={name} className={`h-full w-full object-cover ${className}`} draggable={false} /> : <div className="shimmer h-full w-full bg-surface-3" aria-label="Đang tải ảnh" />;
}

/* ---------- Tài sản ---------- */
export const AssetNode = memo(function AssetNode({ data }: NodeProps) {
  const { names, open, related, pickImage, approve, busy } = useCanvas();
  const name = (data as { name: string }).name;
  const a = names.get(name)?.asset;
  if (!a) return null;
  const dim = open !== null && !related.has(name);
  const focus = open !== null && related.has(name);
  const loading = busy === name;
  return (
    <div
      className={`group relative rounded-xl border bg-surface shadow-[0_1px_2px_rgb(52_34_14/0.08)] transition ${focus ? "border-accent ring-2 ring-accent/30" : "border-line-strong"} ${dim ? "opacity-35" : ""}`}
      style={{ width: DIM.assetW }}
    >
      <Handle type="source" position={Position.Right} id="out" className={handleCls} />
      <div className="relative m-1.5 h-[132px] overflow-hidden rounded-lg bg-surface-2">
        {a.image ? (
          <>
            <Thumb image={a.image} name={a.name} />
            <button
              onClick={(e) => { e.stopPropagation(); pickImage(a.name); }}
              className="nodrag nopan absolute inset-x-2 bottom-2 inline-flex items-center justify-center gap-1 rounded-md bg-black/65 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100"
            >
              <ImagePlus size={12} /> Đổi ảnh
            </button>
          </>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); pickImage(a.name); }}
            disabled={loading}
            className="nodrag nopan flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-strong text-[11.5px] text-muted transition hover:border-accent hover:text-accent"
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
            {loading ? "Đang tải..." : "Tải ảnh lên"}
          </button>
        )}
      </div>
      <div className="px-2.5 pb-2.5">
        <div className="truncate font-mono text-[11.5px] font-semibold" title={a.name}>{a.name}</div>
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
            <span className="text-subtle">{a.usedIn ? a.usedIn : "chưa dùng"}</span>
          )}
        </div>
      </div>
    </div>
  );
});

/* ---------- Giọng ---------- */
export const VoiceNode = memo(function VoiceNode({ data }: NodeProps) {
  const { names, open, related } = useCanvas();
  const name = (data as { name: string }).name;
  const v = names.get(name)?.voice;
  if (!v) return null;
  const dim = open !== null && !related.has(name);
  const focus = open !== null && related.has(name);
  return (
    <div
      className={`relative rounded-xl border bg-surface p-2.5 shadow-[0_1px_2px_rgb(52_34_14/0.08)] transition ${focus ? "border-accent ring-2 ring-accent/30" : "border-line-strong"} ${dim ? "opacity-35" : ""}`}
      style={{ width: DIM.assetW, height: DIM.voiceH }}
    >
      <Handle type="source" position={Position.Right} id="out" className={handleCls} />
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/10 text-accent"><Mic size={16} /></span>
        <div className="min-w-0">
          <div className="truncate font-mono text-[11.5px] font-semibold" title={v.name}>{v.name}</div>
          <div className="text-[11px] text-muted">Giọng của {v.who}</div>
        </div>
      </div>
      <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-subtle">{v.desc || "Chưa có mô tả giọng."}</p>
      <div className={`mt-1.5 inline-flex items-center gap-1 text-[11px] ${v.file ? "text-ok" : "text-subtle"}`}><span className={`h-1.5 w-1.5 rounded-full ${v.file ? "bg-ok" : "bg-subtle"}`} /> {v.file ? "Đã có audio" : "Chưa có file audio"}</div>
    </div>
  );
});

/* ---------- Clip ---------- */
const clipTone = { "Thành công": "ok", "Bị chặn": "err", "Lỗi": "err", "Đang chạy": "info", "Sẵn sàng": "info", "Nháp": "idle" } as const;

function MiniRef({ name }: { name: string }) {
  const { names } = useCanvas();
  const info = names.get(name);
  const url = useAssetUrl(info?.asset?.image?.key);
  const voice = info?.kind === "voice";
  return (
    <span className="-ml-1.5 grid h-[22px] w-[22px] shrink-0 place-items-center overflow-hidden rounded-full border-2 border-surface bg-surface-3 text-[9px] font-semibold text-muted first:ml-0" title={name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={name} className="h-full w-full object-cover" draggable={false} /> : voice ? <Mic size={11} /> : name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export const ClipNode = memo(function ClipNode({ data }: NodeProps) {
  const { views, open, openClip, send } = useCanvas();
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
      <Handle type="target" position={Position.Top} id="prev" className={handleCls} />
      <Handle type="source" position={Position.Bottom} id="next" className={handleCls} />

      <div className="flex items-center justify-between gap-2 px-3.5 pt-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[15px] font-bold tracking-tight">{c.id}</span>
          <Badge tone={clipTone[c.status]}>{c.status}</Badge>
        </div>
        <span className="text-[11.5px] text-muted">{c.dur}s · {c.shots} shot</span>
      </div>

      <div className="flex gap-3 px-3.5 py-2.5">
        <div className={`relative h-[88px] w-[50px] shrink-0 overflow-hidden rounded-lg ${c.run?.videoUrl ? "border border-line-strong bg-black" : "grid place-items-center border border-dashed border-line-strong bg-surface-2 text-center text-[9.5px] leading-tight text-subtle"}`}>
          {c.run?.videoUrl ? (
            <>
              <video src={c.run.videoUrl} muted loop autoPlay playsInline preload="metadata" className="h-full w-full object-cover" />
              {c.run.draft && <span className="absolute inset-x-0 bottom-0 bg-black/70 text-center text-[8.5px] font-medium text-white">THỬ</span>}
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
            {first || "Chưa có prompt. Mở để soạn, hoặc nhập từ file xlsx của skill dựng phim."}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 px-3.5 pb-2">
        <div className="flex">{v.refs.slice(0, 7).map((n) => <MiniRef key={n} name={n} />)}</div>
        <span className="text-[11.5px] text-muted">{v.refs.length ? `${v.refs.length} tham chiếu${v.refs.length > 7 ? ` (+${v.refs.length - 7})` : ""}` : "Chưa có tham chiếu"}</span>
      </div>

      {c.run?.status === "running" ? (
        <div className="mx-3.5 mb-2.5 rounded-lg bg-accent/10 px-2 py-1.5 text-[11.5px] text-accent">
          <div className="flex items-center justify-between"><span>Đang tạo V{c.run.version} (mô phỏng)…</span><span className="font-mono">{Math.round(c.run.progress * 100)}%</span></div>
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-accent/20"><div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${c.run.progress * 100}%` }} /></div>
        </div>
      ) : (
        <div className={`mx-3.5 mb-2.5 flex items-start gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] leading-snug ${v.ready || c.run ? "bg-ok/10 text-ok" : "bg-warn/10 text-warn"}`}>
          {v.ready || c.run ? <Check size={13} className="mt-px shrink-0" /> : <TriangleAlert size={13} className="mt-px shrink-0" />}
          <span className="line-clamp-2">
            {!v.ready
              ? <>{why}{v.blockers.length > 1 ? ` (+${v.blockers.length - 1})` : ""}</>
              : c.run
                ? `Đã tạo V${c.run.version} (mô phỏng)${c.run.draft ? ", bản thử 480p" : c.run.fullConfirmed ? ", khung cuối đã xác nhận" : ", chờ xác nhận khung cuối"}`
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

export const nodeTypes = { asset: AssetNode, voice: VoiceNode, clip: ClipNode, lane: LaneNode, frame: FrameNode };
