"use client";

import { Loader2, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Btn } from "@/components/ui";
import { IMAGE_MODELS, imageModel, priceText, type ImageModelKey } from "@/lib/imageModels";

const RATIOS = ["9:16", "16:9", "1:1", "4:3", "3:4"] as const;
const usd = (n: number) => priceText(n);

/** new: ra node ảnh mới, giữ ảnh gốc · replace: tạo lại chính node này, thay ảnh tại chỗ */
export type VariantMode = "new" | "replace";
export type VariantInput = { prompt: string; useRef: boolean; ratio: string; model: ImageModelKey; mode: VariantMode };

/**
 * Tạo ảnh mới bằng Seedream từ một ảnh đã có: gõ prompt, chọn lấy ảnh gốc làm tham chiếu hay không.
 * Chỉ đóng bằng nút X, Hủy hoặc Esc (không đóng khi bấm ra ngoài).
 */
export default function VariantDialog({ name, type, desc, imageUrl, canRef, ratio: ratio0, model: model0, onSubmit, onClose }: {
  name: string;
  /** Loại và mô tả sẵn của tài sản, để Agent viết prompt sát hơn */
  type?: string;
  desc?: string;
  imageUrl?: string;
  /** Ảnh gốc đã nằm trên R2 nên làm tham chiếu được */
  canRef: boolean;
  ratio: string;
  model: ImageModelKey;
  onSubmit: (v: VariantInput) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<VariantMode>("replace");
  const [prompt, setPrompt] = useState("");
  const [useRef, setUseRef] = useState(canRef);
  const [ratio, setRatio] = useState<string>(RATIOS.includes(ratio0 as (typeof RATIOS)[number]) ? ratio0 : "9:16");
  const [model, setModel] = useState<ImageModelKey>(model0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const ok = prompt.trim().length > 0;
  const [ai, setAi] = useState(false);
  const [aiErr, setAiErr] = useState("");
  /** Nhờ Agent viết (hoặc viết lại) prompt ảnh từ ý ngắn đang gõ. Gọi Claude Haiku, vài phần trăm cent. */
  const aiWrite = async () => {
    setAi(true);
    setAiErr("");
    try {
      const res = await fetch("/api/agent/image-prompt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, type, desc, idea: prompt, useRef, replace: mode === "replace", ratio }) });
      const body = (await res.json().catch(() => null)) as { prompt?: string; message?: string | string[] } | null;
      if (!res.ok || !body?.prompt) throw new Error(Array.isArray(body?.message) ? body!.message.join(", ") : (body?.message ?? `Lỗi ${res.status}`));
      setPrompt(body.prompt);
    } catch (e) {
      setAiErr((e as Error).message);
    } finally {
      setAi(false);
    }
  };

  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-[3px]">
      <div role="dialog" aria-label={`Tạo ảnh từ ${name}`} className="flex max-h-full w-[min(520px,100%)] flex-col gap-3 overflow-y-auto rounded-2xl border border-line-strong bg-surface p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><Sparkles size={16} className="text-accent" /> Tạo ảnh từ {name}</h3>
          <button onClick={onClose} aria-label="Đóng" className="grid h-7 w-7 place-items-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
        </div>

        <div role="group" aria-label="Kiểu tạo" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 text-[13px]">
          {([["new", "Ảnh mới", `Ra node mới, giữ nguyên ${name}`], ["replace", `Tạo lại ${name}`, "Thay ảnh ngay trên node này"]] as const).map(([k, t, d]) => (
            <button key={k} onClick={() => setMode(k)} aria-pressed={mode === k} className={`rounded-lg px-3 py-2 text-left transition ${mode === k ? "bg-surface-3 shadow-sm ring-1 ring-accent/50" : "text-muted hover:text-fg"}`}>
              <b className="block font-semibold">{t}</b><span className="block text-[11.5px] opacity-80">{d}</span>
            </button>
          ))}
        </div>

        <label className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[13px] transition ${canRef ? (useRef ? "border-accent bg-accent/10" : "border-line hover:bg-surface-2") : "border-line opacity-60"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {imageUrl && <img src={imageUrl} alt={name} className="h-14 w-10 shrink-0 rounded-md object-cover" />}
          <span className="min-w-0 flex-1">
            <b className="block font-semibold">Dùng {name} làm ảnh tham chiếu</b>
            <span className="block text-[12px] text-muted">{canRef ? (useRef ? "Seedream vẽ ảnh mới giữ theo ảnh này (nhân vật, bố cục, phong cách), sửa theo prompt." : "Bỏ chọn thì chỉ tạo từ prompt, không nhìn ảnh gốc.") : "Ảnh này chưa nằm trên R2 nên không làm tham chiếu được."}</span>
          </span>
          <input type="checkbox" checked={useRef} disabled={!canRef} onChange={(e) => setUseRef(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" aria-label="Dùng làm tham chiếu" />
        </label>

        <label className="block text-[12.5px] text-muted">
          <span className="flex items-center justify-between gap-2">
            <span>Prompt ảnh mới <span className="text-subtle">(tiếng Anh cho sát, mô tả cả thứ cần giữ lẫn thứ cần đổi)</span></span>
            <button type="button" onClick={() => void aiWrite()} disabled={ai} title="Gõ ý ngắn bằng tiếng Việt hoặc Anh rồi bấm: Agent viết thành prompt ảnh đầy đủ. Để trống thì Agent viết lại từ mô tả sẵn của tài sản. Tốn rất ít tiền Claude, chưa tạo ảnh." className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent/10 px-2 py-0.5 text-[12px] font-medium text-accent transition hover:bg-accent/20 disabled:opacity-60">{ai ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} {ai ? "Đang viết…" : "AI viết"}</button>
          </span>
          <textarea
            autoFocus
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={4}
            maxLength={4000}
            placeholder={useRef ? "Same woman, now in a red coat, full-body, plain grey studio background…" : "Full-body woman in a grey cardigan and jeans, plain grey studio background…"}
            className="mt-1 block w-full resize-y rounded-xl border border-line-strong bg-surface px-3 py-2 text-[14px] leading-relaxed text-fg outline-none focus:border-accent"
          />
          {aiErr && <span className="mt-1 block text-[12px] text-err">{aiErr}</span>}
        </label>

        <div className="grid grid-cols-2 gap-3 text-[12.5px] text-muted">
          <label>Tỉ lệ
            <select value={ratio} onChange={(e) => setRatio(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-line-strong bg-surface px-2 text-[13px] text-fg">
              {RATIOS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
          <label>Model
            <select value={model} onChange={(e) => setModel(e.target.value as ImageModelKey)} className="mt-1 h-9 w-full rounded-lg border border-line-strong bg-surface px-2 text-[13px] text-fg">
              {IMAGE_MODELS.map((m) => <option key={m.key} value={m.key}>{m.label} · {usd(m.price)}</option>)}
            </select>
          </label>
        </div>

        <p className="text-[11.5px] leading-snug text-subtle">Tốn tiền thật: {usd(imageModel(model).price)} một ảnh. Ảnh lỗi hoặc bị chặn không tính phí. Bấm Tạo ảnh là đóng hộp thoại và quay hiệu ứng đang tạo ngay trên node, bạn làm việc khác được. {mode === "replace" ? "Ảnh cũ giữ tới khi ảnh mới xong; tạo lỗi thì ảnh cũ còn nguyên." : "Ảnh gốc giữ nguyên."} Ảnh có mặt người thật làm tham chiếu có thể bị BytePlus chặn.</p>

        <div className="flex justify-end gap-2">
          <Btn onClick={onClose}>Hủy</Btn>
          <Btn variant="primary" icon={Sparkles} disabled={!ok} onClick={() => onSubmit({ prompt: prompt.trim(), useRef: useRef && canRef, ratio, model, mode })}>{`${mode === "replace" ? "Tạo lại" : "Tạo ảnh mới"} · ${usd(imageModel(model).price)}`}</Btn>
        </div>
      </div>
    </div>
  );
}
