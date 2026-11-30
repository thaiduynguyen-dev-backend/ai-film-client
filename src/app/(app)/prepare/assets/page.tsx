"use client";

import { useRef, useState } from "react";
import { AlertOctagon, Check, Loader2, Mic, Pause, Play, RotateCcw, ShieldAlert, Upload, X, Images } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Segmented } from "@/components/ui";
import type { Asset } from "@/lib/domain";
import { useEpisode } from "@/lib/episode";
import { useImportedScript } from "@/lib/scriptImport";
import { useToast } from "@/components/Toast";
import { checkImage, uploadAssetImage, useAssetUrl } from "@/lib/assetImages";
import { useWorkspace } from "@/lib/workspace";
import { useHealth } from "@/lib/health";

const tone = { "Đã duyệt": "ok", "Chờ duyệt": "warn", "Cần tạo lại": "err", "Chưa tạo": "idle" } as const;

/** Ảnh tài sản đã tải lên R2, xem bằng link ký có hạn. */
function AssetImage({ image, name }: { image: NonNullable<Asset["image"]>; name: string }) {
  const url = useAssetUrl(image.key);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={name} className="h-full w-full rounded-lg object-cover" /> : <div className="shimmer h-full w-full rounded-lg bg-surface-3" aria-label="Đang tải ảnh" />;
}
const types = ["Tất cả", "Nhân vật", "Trang phục", "Đạo cụ", "Giấy tờ", "Địa điểm"] as const;

function Wave({ seed, playing }: { seed: number; playing: boolean }) {
  return (
    <div className="flex h-9 flex-1 items-center gap-[3px]">
      {Array.from({ length: 38 }, (_, i) => {
        const h = 22 + ((i * 37 + seed * 11) % 70);
        return (
          <span
            key={i}
            className="w-[3px] rounded-full bg-accent/70"
            style={{ height: `${h}%`, animation: playing ? `wave ${0.6 + (i % 5) * 0.12}s ease-in-out infinite` : undefined, opacity: playing ? 1 : 0.55 }}
          />
        );
      })}
    </div>
  );
}

export default function Assets() {
  const { assets: list, voices } = useEpisode();
  const { setAssetStatus, setAssetImage } = useImportedScript();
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
  const [playing, setPlaying] = useState<string | null>(null);
  const toast = useToast();

  const shown = list.filter((a) => filter === "Tất cả" || a.type === filter);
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
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const tooMany = sel.length > 10;
  const pending = list.filter((a) => a.status !== "Đã duyệt").length;
  const count = (t: string) => (t === "Tất cả" ? list.length : list.filter((a) => a.type === t).length);

  return (
    <Page>
      <PageHeader icon={Images} help="tab.assets"
        eyebrow="Bước 2–4 · Tài sản và giọng"
        title="Tài sản và giọng"
        desc="Ảnh tham chiếu và audio. Ảnh chưa duyệt hết thì không được viết hay chạy prompt video."
        tag={pending ? <Badge tone="warn">{pending} chưa duyệt</Badge> : <Badge tone="ok">Đã duyệt hết</Badge>}
        actions={
          <>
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

      {list.length === 0 && (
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
                    <button
                      type="button"
                      disabled={uploading || !!blockReason}
                      onClick={(e) => { e.stopPropagation(); pickFor(a); }}
                      className="absolute bottom-3.5 right-3.5 flex items-center gap-1.5 rounded-lg bg-black/60 px-2.5 py-1.5 text-[11.5px] font-medium text-white opacity-0 backdrop-blur-sm transition hover:bg-black/75 focus-visible:opacity-100 group-hover:opacity-100 disabled:hidden"
                    >
                      <Upload size={12} /> Đổi ảnh
                    </button>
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
                  </div>
                )}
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

      {/* Voices */}
      <div className="mt-8">
        <Card title="Voice tham chiếu" desc="Audio tạo ngoài tool (ElevenLabs), đặt tên <Ten>Voice. Không có bước duyệt giọng." right={<Btn size="sm" icon={Upload}>Tải audio lên</Btn>}>
          {voices.length === 0 && <p className="px-5 pb-4 text-[13px] text-muted">Chưa có nhân vật nào trong kịch bản nên chưa có giọng cần tạo.</p>}
          <ul className="divide-y divide-line">
            {voices.map((v, i) => (
              <li key={v.name} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                <div className="flex min-w-[200px] items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent"><Mic size={16} /></div>
                  <div>
                    <div className="font-mono text-[13.5px] font-medium">{v.name}</div>
                    <div className="text-xs text-subtle">{v.who}</div>
                  </div>
                </div>
                <p className="min-w-[220px] flex-1 text-[13px] text-muted">{v.desc || "Mô tả giọng: nhờ skill dựng phim viết, tạo ngoài tool (ElevenLabs), đặt tên " + v.name + "."}</p>
                {v.state === "Đã tạo" ? (
                  <div className="flex w-72 items-center gap-3">
                    <button
                      onClick={() => setPlaying(playing === v.name ? null : v.name)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink transition hover:brightness-110"
                      aria-label="Phát thử"
                    >
                      {playing === v.name ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
                    </button>
                    <Wave seed={i + 2} playing={playing === v.name} />
                  </div>
                ) : (
                  <div className="w-72 text-[13px] text-subtle">Chưa có audio</div>
                )}
                <Badge tone={v.state === "Đã tạo" ? "ok" : "idle"}>{v.state}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Sticky action bar */}
      <div className={`no-reveal fixed bottom-6 left-1/2 z-40 -translate-x-1/2 transition-all duration-300 lg:ml-[128px] ${sel.length ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}>
        <div className="flex items-center gap-3 rounded-2xl border border-line-strong bg-surface-2/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
          <span className={`text-sm font-medium tabular-nums ${tooMany ? "text-err" : ""}`}>{sel.length}/10 ảnh đã chọn</span>
          <span className="h-5 w-px bg-line-strong" />
          <Btn variant="ghost" size="sm" icon={X} onClick={() => setSel([])}>Bỏ chọn</Btn>
          <Btn variant="danger" size="sm" icon={RotateCcw} disabled={tooMany} onClick={() => set("Cần tạo lại")}>Cần tạo lại</Btn>
          <Btn variant="primary" size="sm" icon={Check} disabled={tooMany} onClick={() => set("Đã duyệt")}>Duyệt</Btn>
        </div>
      </div>
    </Page>
  );
}
