"use client";

import { scriptContextOf, writeImagePrompt } from "@/lib/imagePrompt";
import { useRef, useState } from "react";
import { AlertOctagon, Check, Loader2, Mic, RotateCcw, ShieldAlert, Eye, Sparkles, Upload, X, Images } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Segmented } from "@/components/ui";
import type { Asset } from "@/lib/domain";
import { useEpisode } from "@/lib/episode";
import { useImportedScript } from "@/lib/scriptImport";
import { useToast } from "@/components/Toast";
import { checkAudio, checkImage, uploadAssetAudio, uploadAssetImage, useAssetUrl } from "@/lib/assetImages";
import { useGenerateAsset } from "@/components/useGenerateAsset";
import ImageLightbox from "@/components/ImageLightbox";
import type { Voice } from "@/lib/domain";
import { useWorkspace } from "@/lib/workspace";
import { useHealth } from "@/lib/health";

const tone = { "Đã duyệt": "ok", "Chờ duyệt": "warn", "Cần tạo lại": "err", "Chưa tạo": "idle" } as const;

/** Ảnh tài sản đã tải lên R2, xem bằng link ký có hạn. */
function AssetImage({ image, name }: { image: NonNullable<Asset["image"]>; name: string }) {
  const url = useAssetUrl(image.key);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={name} className="h-full w-full rounded-lg object-cover" /> : <div className="shimmer h-full w-full rounded-lg bg-surface-3" aria-label="Đang tải ảnh" />;
}
const types = ["Tất cả", "Nhân vật", "Trang phục", "Đạo cụ", "Giấy tờ", "Địa điểm", "Giọng"] as const;

/** Nghe thử audio giọng đã tải lên R2 (link ký có hạn). */
function VoiceAudio({ file }: { file: NonNullable<Voice["file"]> }) {
  const url = useAssetUrl(file.key);
  return url ? (
    <audio controls preload="none" src={url} className="h-9 w-full" />
  ) : (
    <div className="shimmer h-9 w-full rounded-full bg-surface-3" aria-label="Đang tải audio" />
  );
}

export default function Assets() {
  const { assets: list, voices } = useEpisode();
  const { stored, setAssetStatus, setAssetImage, setVoiceFile, setImagePrompt } = useImportedScript();
  const [writing, setWriting] = useState<ReadonlySet<string>>(() => new Set());
  const confirmChain = useRef<Promise<unknown>>(Promise.resolve());
  const [writingAll, setWritingAll] = useState(false);
  const { project } = useWorkspace();
  const fileInput = useRef<HTMLInputElement>(null);
  const singleInput = useRef<HTMLInputElement>(null);
  const [singleTarget, setSingleTarget] = useState<Asset | null>(null);
  const [uploading, setUploading] = useState(false);
  const { health, failed } = useHealth();
  // Backend chưa có chỗ lưu ảnh (R2) hoặc không kết nối được: báo rõ thay vì để bấm rồi im lặng
  const r2Missing = !!health && !health.r2;
  const blockReason = failed ? "không kết nối được backend" : r2Missing ? "server chưa cấu hình R2" : "";
  const [filter, setFilter] = useState<(typeof types)[number]>("Tất cả");
  const [sel, setSel] = useState<string[]>([]);
  const audioInput = useRef<HTMLInputElement>(null);
  const singleAudio = useRef<HTMLInputElement>(null);
  const [audioTarget, setAudioTarget] = useState<Voice | null>(null);
  const [audioBusy, setAudioBusy] = useState(false);
  const toast = useToast();
  const { generate, generating } = useGenerateAsset();
  const [view, setView] = useState<{ key: string; name: string } | null>(null);

  const shown = filter === "Giọng" ? [] : list.filter((a) => filter === "Tất cả" || a.type === filter);
  const set = (status: Asset["status"]) => {
    const picked = list.filter((a) => sel.includes(a.id));
    // Chỉ duyệt được ảnh đã tải lên
    const targets = status === "Đã duyệt" ? picked.filter((a) => a.image) : picked;
    const skipped = picked.length - targets.length;
    if (targets.length === 0) {
      toast({ title: "Chưa có ảnh để duyệt", desc: "Tải ảnh lên cho tài sản trước, rồi mới duyệt.", tone: "warn" });
      return;
    }
    setAssetStatus(targets.map((a) => a.name), status);
    setSel([]);
    toast(status === "Đã duyệt"
      ? { title: `Đã duyệt ${targets.length} ảnh`, desc: skipped ? `${skipped} tài sản chưa có ảnh nên bỏ qua.` : "Ghi dữ liệu từ ảnh vào Thông tin cố định." }
      : { title: `Đã đánh dấu ${targets.length} ảnh cần tạo lại`, desc: "Thêm prompt sửa ở ghi chú duyệt.", tone: "warn" });
  };

  /** Duyệt hết mọi ảnh đang chờ duyệt (chỉ tài sản đã có ảnh; ảnh bị đánh dấu "Cần tạo lại" giữ nguyên) */
  const waiting = list.filter((a) => a.image && a.status === "Chờ duyệt");
  const approveAll = () => {
    if (!waiting.length) return;
    setAssetStatus(waiting.map((a) => a.name), "Đã duyệt");
    setSel([]);
    toast({ title: `Đã duyệt ${waiting.length} ảnh`, desc: "Ảnh đánh dấu Cần tạo lại và tài sản chưa có ảnh được giữ nguyên." });
  };

  /** Agent viết prompt ảnh cho một tài sản từ kịch bản, lưu vào kế hoạch ảnh. Trả về prompt, hoặc null nếu lỗi (đã báo). */
  const writePrompt = async (a: Asset): Promise<string | null> => {
    try {
      const { desc, context } = scriptContextOf(stored?.data, a.name);
      const p = await writeImagePrompt({ name: a.name, type: a.type, desc, context, ratio: a.ratio });
      setImagePrompt(a.name, p);
      return p;
    } catch (e) {
      toast({ title: `Agent chưa viết được prompt ${a.name}`, desc: (e as Error).message, tone: "error" });
      return null;
    }
  };
  /** Một nút: Agent viết prompt từ kịch bản rồi hỏi xác nhận (kèm giá) để Seedream tạo ảnh. Hủy ở bước xác nhận thì prompt vẫn được giữ. */
  const aiMake = async (a: Asset) => {
    if (writing.has(a.name) || generating.has(a.name)) return;
    setWriting((s) => new Set(s).add(a.name));
    const p = await writePrompt(a);
    setWriting((s) => { const n = new Set(s); n.delete(a.name); return n; });
    // Hộp xác nhận hiện lần lượt từng cái; sau khi xác nhận, ảnh tạo song song, không chờ nhau
    if (p) confirmChain.current = confirmChain.current.then(() => generate({ ...a, prompt: p }).catch(() => undefined));
  };
  /** Agent viết prompt ảnh cho mọi tài sản chưa có prompt. Chỉ tốn tiền Claude rất ít, chưa tạo ảnh nào. */
  const needPrompt = list.filter((a) => !a.prompt && !a.image);
  const writeAll = async () => {
    if (writingAll) return;
    setWritingAll(true);
    let ok = 0;
    for (const a of needPrompt) { if (await writePrompt(a)) ok++; else break; }
    setWritingAll(false);
    if (ok) toast({ title: `Agent đã viết prompt ảnh cho ${ok} tài sản`, desc: "Xem và sửa ở màn Tạo ảnh. Bấm Tạo ảnh trên từng thẻ khi muốn Seedream vẽ (tốn tiền).", tone: "success" });
  };

  /** Tải nhiều ảnh: khớp theo tên file với tên tài sản (Nora.png vào Nora). Chọn đúng một thẻ và một ảnh thì gán thẳng cho thẻ đó. */
  const onFiles = async (files: File[], forced?: Asset) => {
    if (files.length === 0) return;
    setUploading(true);
    const byName = new Map(list.map((a) => [a.name.toLowerCase(), a]));
    const selected = list.filter((a) => sel.includes(a.id));
    let ok = 0;
    const problems: string[] = [];
    for (const f of files) {
      const base = f.name.replace(/\.[^.]+$/, "");
      let target = forced ?? byName.get(base.toLowerCase());
      if (!target && files.length === 1 && selected.length === 1) target = selected[0];
      if (!target) { problems.push(`${f.name}: tên file không khớp tài sản nào (dùng nút Tải ảnh lên trên thẻ để chọn ảnh bất kỳ)`); continue; }
      const why = await checkImage(f);
      if (why) { problems.push(`${f.name}: ${why}`); continue; }
      try {
        const r = await uploadAssetImage(project.id, target.name, f);
        setAssetImage(target.name, { key: r.key, fileName: f.name });
        ok++;
      } catch (e) {
        problems.push(`${f.name}: ${(e as Error).message}`);
      }
    }
    setUploading(false);
    toast({
      title: ok ? `Đã tải ${ok} ảnh lên` : "Không tải được ảnh nào",
      desc: problems.length ? `${problems.length} ảnh bị bỏ: ${problems.slice(0, 2).join("; ")}${problems.length > 2 ? "…" : ""}` : "Ảnh ở trạng thái Chờ duyệt.",
      tone: problems.length ? (ok ? "warn" : "error") : "success",
    });
  };
  /** Tải một ảnh (tên file bất kỳ) cho đúng thẻ đã bấm */
  const pickFor = (a: Asset) => { setSingleTarget(a); singleInput.current?.click(); };
  /** Tải audio giọng: khớp theo tên file với tên giọng (MaraVoice.mp3 vào MaraVoice). Có thể chọn nhiều file. */
  const onAudio = async (files: File[], forced?: Voice) => {
    if (files.length === 0) return;
    setAudioBusy(true);
    const byName = new Map(voices.map((v) => [v.name.toLowerCase(), v]));
    let ok = 0;
    const problems: string[] = [];
    for (const f of files) {
      const base = f.name.replace(/\.[^.]+$/, "");
      let target = forced ?? byName.get(base.toLowerCase());
      if (!target && files.length === 1 && voices.length === 1) target = voices[0];
      if (!target) { problems.push(`${f.name}: tên file không khớp giọng nào (dùng nút Tải lên ở từng dòng để chọn file bất kỳ)`); continue; }
      const why = checkAudio(f);
      if (why) { problems.push(`${f.name}: ${why}`); continue; }
      try {
        const r = await uploadAssetAudio(project.id, target.name, f);
        setVoiceFile(target.name, { key: r.key, fileName: f.name });
        ok++;
      } catch (e) {
        problems.push(`${f.name}: ${(e as Error).message}`);
      }
    }
    setAudioBusy(false);
    toast({
      title: ok ? `Đã tải ${ok} audio lên` : "Không tải được audio nào",
      desc: problems.length ? `${problems.length} file bị bỏ: ${problems.slice(0, 2).join("; ")}${problems.length > 2 ? "…" : ""}` : "Bấm nút phát để nghe thử.",
      tone: problems.length ? (ok ? "warn" : "error") : "success",
    });
  };
  const pickAudioFor = (v: Voice) => { setAudioTarget(v); singleAudio.current?.click(); };
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const tooMany = sel.length > 10;
  const pending = list.filter((a) => a.status !== "Đã duyệt").length;
  const count = (t: string) => (t === "Tất cả" ? list.length : t === "Giọng" ? voices.length : list.filter((a) => a.type === t).length);

  return (
    <Page>
      <PageHeader icon={Images} help="tab.assets"
        eyebrow="Bước 2–4 · Tài sản và giọng"
        title="Tài sản và giọng"
        desc="Ảnh tham chiếu và audio. Ảnh chưa duyệt hết thì không được viết hay chạy prompt video."
        tag={pending ? <Badge tone="warn">{pending} chưa duyệt</Badge> : <Badge tone="ok">Đã duyệt hết</Badge>}
        actions={
          <>
            {needPrompt.length > 0 && <Btn icon={writingAll ? Loader2 : Sparkles} disabled={writingAll} title="Agent đọc kịch bản và viết prompt ảnh cho các tài sản chưa có. Chưa tạo ảnh, chỉ tốn rất ít tiền Claude." onClick={() => void writeAll()}>{writingAll ? "Agent đang viết…" : `Agent viết prompt ảnh (${needPrompt.length})`}</Btn>}
            <Btn icon={Check} disabled={!waiting.length} title={waiting.length ? "Duyệt mọi ảnh đang chờ duyệt" : "Không có ảnh nào đang chờ duyệt"} onClick={approveAll}>Duyệt tất cả{waiting.length ? ` (${waiting.length})` : ""}</Btn>
            <Btn variant="primary" icon={uploading ? Loader2 : Upload} disabled={uploading || list.length === 0 || !!blockReason} title={blockReason ? blockReason.charAt(0).toUpperCase() + blockReason.slice(1) : undefined} onClick={() => fileInput.current?.click()}>{uploading ? "Đang tải…" : "Tải ảnh lên"}</Btn>
            <input
              ref={singleInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f && singleTarget) void onFiles([f], singleTarget); }}
            />
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ""; void onFiles(fs); }}
            />
          </>
        }
      />

      {blockReason && (
        <div role="alert" className="mb-5 flex gap-3 rounded-xl border border-err/30 bg-err/5 p-3.5 text-[13px]">
          <AlertOctagon size={18} className="mt-0.5 shrink-0 text-err" />
          <div className="text-muted">
            <span className="font-medium text-err">Chưa tải ảnh lên được: {blockReason}.</span>{" "}
            {failed
              ? "Kiểm tra backend đang chạy (cổng 4000) và client đã đặt BACKEND_URL."
              : <>Ảnh được lưu trên Cloudflare R2. Điền 4 biến <span className="font-mono text-[12px]">R2_ACCOUNT_ID</span>, <span className="font-mono text-[12px]">R2_ACCESS_KEY_ID</span>, <span className="font-mono text-[12px]">R2_SECRET_ACCESS_KEY</span>, <span className="font-mono text-[12px]">R2_BUCKET</span> trong <span className="font-mono text-[12px]">server\.env</span> rồi chạy lại backend.</>}
          </div>
        </div>
      )}

      <div className="mb-5 flex gap-3 rounded-xl border border-warn/30 bg-warn/5 p-3.5 text-[13px]">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-warn" />
        <div className="text-muted">
          <span className="font-medium text-fg">Ảnh nhân vật và quy định mặt người thật của BytePlus.</span> Ảnh tải lên trực tiếp mà giống mặt người thật sẽ bị chặn khi gửi. Dùng ảnh do model BytePlus tạo ra, nhân vật số có sẵn, hoặc ảnh đã đăng ký thành <span className="font-mono text-[12px]">asset://</span> có cấp phép. Audio tham chiếu nhận wav hoặc mp3, mỗi file tối đa 15 MB.
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={types.map((t) => ({ value: t, label: t, count: count(t) }))}
        />
        <span className="max-w-[460px] text-right text-xs leading-snug text-subtle">Tải ảnh: bấm nút trên từng thẻ (tên file tùy ý), hoặc nút Tải ảnh lên ở trên để tải nhiều ảnh cùng lúc, đặt tên file đúng tên tài sản (ví dụ Mara.png). Duyệt tối đa 10 ảnh mỗi lượt.</span>
      </div>

      {list.length === 0 && filter !== "Giọng" && (
        <div className="surface rounded-xl px-6 py-10 text-center text-[13.5px] text-muted">
          Kịch bản của tập này không có tài sản mới nào cần làm ảnh.
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {shown.map((a, ai) => {
          const on = sel.includes(a.id);
          return (
            <div
              key={a.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              onClick={() => toggle(a.id)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(a.id); } }}
              style={{ "--i": ai } as React.CSSProperties}
              className={`surface reveal lift group relative cursor-pointer rounded-xl p-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${on ? "!border-accent ring-2 ring-accent/40" : ""}`}
            >
              <div className="relative flex aspect-[4/5] items-center justify-center rounded-lg bg-surface-2/70 p-2">
                {a.image ? (
                  <>
                    <AssetImage image={a.image} name={a.name} />
                    <div className="absolute inset-x-3.5 bottom-3.5 flex gap-1.5 opacity-0 [@media(hover:none)]:opacity-100 transition focus-within:opacity-100 group-hover:opacity-100">
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); setView({ key: a.image!.key, name: a.name }); }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-black/65 px-2 py-1.5 text-[11.5px] font-medium text-white backdrop-blur-sm transition hover:bg-black/80"
                      >
                        <Eye size={12} /> Xem
                      </button>
                      {a.prompt && (
                        <button
                          type="button"
                          disabled={generating.has(a.name) || !!blockReason}
                          onClick={(e) => { e.stopPropagation(); void generate(a); }}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-black/65 px-2 py-1.5 text-[11.5px] font-medium text-white backdrop-blur-sm transition hover:bg-black/80 disabled:hidden"
                        >
                          <Sparkles size={12} /> Tạo lại
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={uploading || !!blockReason}
                        onClick={(e) => { e.stopPropagation(); pickFor(a); }}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-black/65 px-2 py-1.5 text-[11.5px] font-medium text-white backdrop-blur-sm transition hover:bg-black/80 disabled:hidden"
                      >
                        <Upload size={12} /> Đổi ảnh
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2.5 rounded-lg border border-dashed border-line-strong text-xs text-subtle">
                    Chưa có ảnh
                    <button
                      type="button"
                      disabled={uploading || !!blockReason}
                      title={blockReason ? blockReason.charAt(0).toUpperCase() + blockReason.slice(1) : "Chọn một ảnh bất kỳ cho tài sản này"}
                      onClick={(e) => { e.stopPropagation(); pickFor(a); }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-surface px-3 py-1.5 text-[12.5px] font-medium text-fg shadow-sm transition hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Upload size={13} /> Tải ảnh lên
                    </button>
                    {!a.prompt && (
                      <button
                        type="button"
                        disabled={generating.has(a.name) || writing.has(a.name) || !!blockReason}
                        title={blockReason ? blockReason.charAt(0).toUpperCase() + blockReason.slice(1) : "Agent đọc kịch bản, viết prompt ảnh rồi hỏi xác nhận để Seedream tạo ảnh (tốn tiền thật khi bạn xác nhận)"}
                        onClick={(e) => { e.stopPropagation(); void aiMake(a); }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[12.5px] font-medium text-accent-ink shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {writing.has(a.name) ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />} {writing.has(a.name) ? "Agent đang viết…" : "AI tạo ảnh"}
                      </button>
                    )}
                    {a.prompt && (
                      <button
                        type="button"
                        disabled={generating.has(a.name) || !!blockReason}
                        title={blockReason ? blockReason.charAt(0).toUpperCase() + blockReason.slice(1) : "Tạo ảnh bằng Seedream từ prompt ảnh của kịch bản (tốn tiền)"}
                        onClick={(e) => { e.stopPropagation(); void generate(a); }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-[12.5px] font-medium text-accent-ink shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Sparkles size={13} /> Tạo ảnh
                      </button>
                    )}
                  </div>
                )}
                {generating.has(a.name) && <div className="absolute inset-0 z-10 grid place-items-center rounded-lg bg-black/60 text-center text-[12px] font-medium text-white backdrop-blur-[1px]"><span className="flex flex-col items-center gap-1.5"><Loader2 size={20} className="animate-spin" />Seedream đang vẽ…</span></div>}
                <span key={String(on)} className={`${on ? "pop " : ""}absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-md border transition ${on ? "border-accent bg-accent text-accent-ink" : "border-white/30 bg-black/30 text-transparent group-hover:text-white/60"}`}>
                  <Check size={13} strokeWidth={3} />
                </span>
                {a.versions > 0 && <span className="absolute right-2 top-2 rounded-md bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-white/85">V{a.versions}</span>}
              </div>
              <div className="px-0.5 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[13px] font-medium">{a.name}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11.5px] text-subtle">
                  <span>{a.type}</span><span>{a.ratio}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge tone={tone[a.status]}>{a.status}</Badge>
                  {a.type === "Nhân vật" && a.src && (
                    <Badge tone={a.src === "upload" ? "warn" : "ok"} dot={false}>{a.src === "model" ? "Model tạo" : a.src === "asset" ? "asset://" : "Tải lên"}</Badge>
                  )}
                </div>
                {a.note && <p className="mt-2 text-[11.5px] leading-snug text-err/90">{a.note}</p>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Voices: chỉ hiện ở tab Tất cả và Giọng */}
      {(filter === "Tất cả" || filter === "Giọng") && <div className="mt-8">
        <Card title="Voice tham chiếu" desc="Audio tạo ngoài tool (ElevenLabs), đặt tên <Ten>Voice. Không có bước duyệt giọng." right={
          <>
            <Btn size="sm" icon={audioBusy ? Loader2 : Upload} disabled={audioBusy || voices.length === 0 || !!blockReason} title={blockReason ? `Chưa tải được: ${blockReason}` : "Chọn nhiều file, khớp theo tên (MaraVoice.mp3 vào MaraVoice)"} onClick={() => audioInput.current?.click()}>{audioBusy ? "Đang tải..." : "Tải audio lên"}</Btn>
            <input ref={audioInput} type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" multiple className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; void onAudio(f); }} />
            <input ref={singleAudio} type="file" accept=".wav,.mp3,audio/wav,audio/mpeg" className="hidden" onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (audioTarget) void onAudio(f, audioTarget); }} />
          </>
        }>
          {voices.length === 0 && <p className="px-5 pb-4 text-[13px] text-muted">Chưa có nhân vật nào trong kịch bản nên chưa có giọng cần tạo.</p>}
          <ul className="divide-y divide-line">
            {voices.map((v) => (
              <li key={v.name} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                <div className="flex min-w-[200px] items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent"><Mic size={16} /></div>
                  <div>
                    <div className="font-mono text-[13.5px] font-medium">{v.name}</div>
                    <div className="text-xs text-subtle">{v.who}</div>
                  </div>
                </div>
                <p className="min-w-[220px] flex-1 text-[13px] text-muted">{v.desc || "Mô tả giọng: nhờ skill dựng phim viết, tạo ngoài tool (ElevenLabs), đặt tên " + v.name + "."}</p>
                <div className="flex w-80 items-center gap-2">
                  {v.file ? (
                    <div className="min-w-0 flex-1">
                      <VoiceAudio file={v.file} />
                      <div className="mt-0.5 truncate text-[11px] text-subtle" title={v.file.fileName}>{v.file.fileName}</div>
                    </div>
                  ) : (
                    <div className="flex-1 text-[13px] text-subtle">Chưa có audio</div>
                  )}
                  <Btn size="sm" variant={v.file ? "ghost" : "secondary"} icon={Upload} disabled={audioBusy || !!blockReason} title={blockReason ? `Chưa tải được: ${blockReason}` : "Chọn file WAV hoặc MP3 bất kỳ cho giọng này"} onClick={() => pickAudioFor(v)}>{v.file ? "Đổi" : "Tải lên"}</Btn>
                </div>
                <Badge tone={v.state === "Đã tạo" ? "ok" : "idle"}>{v.state}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>}

      {view && <ImageLightbox imageKey={view.key} name={view.name} onClose={() => setView(null)} />}

      {/* Sticky action bar */}
      <div className={`no-reveal fixed bottom-6 left-1/2 z-40 -translate-x-1/2 transition-all duration-300 lg:ml-[128px] ${sel.length ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}>
        <div className="flex items-center gap-3 rounded-2xl border border-line-strong bg-surface-2/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
          <span className={`text-sm font-medium tabular-nums ${tooMany ? "text-err" : ""}`}>{sel.length}/10 ảnh đã chọn</span>
          <span className="h-5 w-px bg-line-strong" />
          <Btn variant="ghost" size="sm" icon={X} onClick={() => setSel([])}>Bỏ chọn</Btn>
          <Btn variant="danger" size="sm" icon={RotateCcw} disabled={tooMany} onClick={() => set("Cần tạo lại")}>Cần tạo lại</Btn>
          <Btn variant="primary" size="sm" icon={Check} disabled={tooMany} onClick={() => set("Đã duyệt")}>Duyệt</Btn>
          <Btn size="sm" icon={Check} disabled={!waiting.length} title="Duyệt mọi ảnh đang chờ duyệt, không cần chọn" onClick={approveAll}>Duyệt tất cả ({waiting.length})</Btn>
        </div>
      </div>
    </Page>
  );
}
