"use client";

import { useMemo, useState } from "react";
import { Check, Eye, Loader2, RotateCcw, Sparkles, Trash2, Wand2 } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader } from "@/components/ui";
import BusyOverlay from "@/components/BusyOverlay";
import ImageLightbox from "@/components/ImageLightbox";
import { useAlert, useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { generateAssetImage, useAssetUrl } from "@/lib/assetImages";
import { IMAGE_MODELS, imageModel, useImageModel, type ImageModelKey } from "@/lib/imageModels";
import type { Asset } from "@/lib/domain";
import { useEpisode } from "@/lib/episode";
import { useHealth } from "@/lib/health";
import { useImportedScript } from "@/lib/scriptImport";
import { useWorkspace } from "@/lib/workspace";

const RATIOS = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"] as const;
const usd = (n: number) => `$${n.toFixed(3).replace(".", ",")}`;
const tone = { "Đã duyệt": "ok", "Chờ duyệt": "warn", "Cần tạo lại": "err", "Chưa tạo": "idle" } as const;

function Pic({ k, name, className = "", fit = "cover" }: { k: string | undefined; name: string; className?: string; fit?: "cover" | "contain" }) {
  const url = useAssetUrl(k);
  if (!k) return <div className={`grid place-items-center bg-surface-3/60 text-[11px] text-subtle ${className}`}>Chưa có ảnh</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={name} className={`${fit === "contain" ? "object-contain" : "object-cover"} ${className}`} /> : <div className={`shimmer bg-surface-3 ${className}`} aria-label="Đang tải ảnh" />;
}

export default function ImagesStudio() {
  const { assets } = useEpisode();
  const { stored, setAssetImage, addCandidate, removeCandidate } = useImportedScript();
  const { project } = useWorkspace();
  const { health, failed } = useHealth();
  const toast = useToast();
  const ask = useConfirm();
  const alertErr = useAlert();

  const blockReason = failed ? "không kết nối được backend" : health && !health.r2 ? "server chưa cấu hình R2" : "";
  const [pick, setPick] = useState<string>("");
  const asset: Asset | undefined = assets.find((a) => a.name === pick) ?? assets[0];

  // Prompt và tỉ lệ sửa tay theo từng tài sản (chưa sửa thì dùng của kịch bản)
  const [prompts, setPrompts] = useState<Record<string, string>>({});
  const [ratios, setRatios] = useState<Record<string, string>>({});
  const [count, setCount] = useState(2);
  const [view, setView] = useState<{ key: string; name: string } | null>(null);
  const [progress, setProgress] = useState<{ name: string; i: number; n: number } | null>(null);

  const prompt = asset ? (prompts[asset.name] ?? asset.prompt ?? "") : "";
  const ratio = asset ? (ratios[asset.name] ?? asset.ratio) : "16:9";
  const cands = useMemo(() => (asset ? (stored?.assetCandidates?.[asset.name] ?? []) : []), [asset, stored]);
  const [mk, setMk] = useImageModel();
  const model = imageModel(mk);
  const PRICE = model.price;
  const edited = !!asset && prompts[asset.name] !== undefined && prompts[asset.name] !== (asset.prompt ?? "");

  const run = async () => {
    if (!asset) return;
    if (!prompt.trim()) { toast({ title: "Chưa có prompt ảnh", desc: "Nhập prompt vào ô bên trên rồi tạo.", tone: "warn" }); return; }
    const ok = await ask({
      title: `Tạo ${count} ảnh cho ${asset.name}?`,
      desc: `${model.label} của BytePlus sẽ vẽ từ prompt bên dưới. Tốn tiền thật.`,
      tone: "danger",
      rows: [{ label: "Tài sản", value: asset.name }, { label: "Model", value: model.label }, { label: "Tỉ lệ", value: ratio }, { label: "Số ảnh", value: String(count) }],
      amount: usd(count * PRICE),
      detail: prompt,
      note: "Ảnh lỗi hoặc bị chặn kiểm duyệt thì không tính phí. Mỗi ảnh mất vài chục giây.",
      confirmLabel: "Tạo ảnh",
    });
    if (!ok) return;
    let done = 0;
    const errs: string[] = [];
    for (let i = 1; i <= count; i++) {
      setProgress({ name: asset.name, i, n: count });
      try {
        const r = await generateAssetImage(project.id, asset.name, prompt, ratio, mk);
        addCandidate(asset.name, { key: r.key, at: Date.now() });
        done++;
      } catch (e) {
        errs.push((e as Error).message);
        break; // lỗi thì dừng, khỏi gửi tiếp và lặp lại cùng một lỗi
      }
    }
    setProgress(null);
    if (errs.length) void alertErr({ title: `Không tạo được ảnh ${asset.name}`, desc: done ? `Đã tạo ${done}/${count} ảnh, ảnh còn lại bị từ chối. Ảnh bị từ chối không tính phí.` : "BytePlus hoặc máy chủ từ chối. Không bị tính phí.", detail: errs[0] });
    else toast({ title: `Đã tạo ${done} ảnh ${asset.name}`, desc: "Xem ở mục Ứng viên, chọn ảnh ưng ý làm ảnh tài sản.", tone: "success" });
  };

  const use = (key: string) => {
    if (!asset) return;
    setAssetImage(asset.name, { key, fileName: `${asset.name}-seedream.png` });
    removeCandidate(asset.name, key);
    toast({ title: `Đã dùng ảnh làm ảnh ${asset.name}`, desc: "Ảnh ở trạng thái Chờ duyệt, duyệt ở trang Tài sản và giọng.", tone: "success" });
  };

  return (
    <Page>
      <PageHeader icon={Sparkles} help="tab.images"
        eyebrow="Bước 2–4 · Tạo ảnh"
        title="Tạo ảnh bằng Seedream"
        desc="Tạo ảnh nhân vật, đạo cụ, địa điểm ngay trong tool bằng BytePlus. Ảnh do model tạo nên ít bị chặn “mặt người thật”."
      />
      {blockReason && <div role="alert" className="mb-5 rounded-xl border border-err/30 bg-err/5 p-3.5 text-[13px] text-muted">Chưa tạo ảnh được: {blockReason}.</div>}
      {assets.length === 0 && <div className="surface rounded-xl px-6 py-10 text-center text-[13.5px] text-muted">Tập này chưa có tài sản nào. Nhập kịch bản (xlsx) ở tab Kịch bản trước.</div>}

      {asset && (
        <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
          <ul className="surface max-h-[calc(100vh-220px)] space-y-1 self-start overflow-y-auto rounded-xl p-2">
            {assets.map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => setPick(a.name)}
                  className={`flex w-full items-center gap-3 rounded-lg p-2 text-left transition ${a.name === asset.name ? "bg-accent/10 ring-1 ring-accent/40" : "hover:bg-surface-3"}`}
                >
                  <Pic k={a.image?.key} name={a.name} className="h-16 w-16 shrink-0 rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-[13px] font-medium">{a.name}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-subtle">{a.type} <Badge tone={tone[a.status]} dot={false}>{a.status}</Badge></span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="space-y-5">
            {asset.image && (
              <button type="button" onClick={() => setView({ key: asset.image!.key, name: asset.name })} aria-label={`Xem ảnh ${asset.name} to hơn`} title="Bấm để xem toàn màn hình" className="group relative block w-full overflow-hidden rounded-xl border border-line bg-black/40">
                <Pic k={asset.image.key} name={asset.name} fit="contain" className="mx-auto max-h-[62vh] min-h-[220px] w-full" />
                <span className="absolute right-3 top-3 flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[11.5px] font-medium text-white opacity-0 transition group-hover:opacity-100"><Eye size={12} /> Xem toàn màn hình</span>
                <span className="absolute bottom-3 left-3 rounded-md bg-black/65 px-2 py-1 text-[11.5px] text-white">Ảnh hiện tại · {asset.status}</span>
              </button>
            )}
            <Card title={asset.name} desc={`${asset.type}${asset.usedIn ? ` · dùng ở ${asset.usedIn}` : ""}`}
>
              <div className="space-y-3.5 px-5 pb-5">
                <label className="block text-[12px] font-medium text-muted">
                  <span className="flex items-center justify-between">Prompt ảnh (tiếng Anh)
                    {edited && <button onClick={() => setPrompts((p) => { const { [asset.name]: _x, ...r } = p; void _x; return r; })} className="inline-flex items-center gap-1 text-[11.5px] font-normal text-accent hover:underline"><RotateCcw size={11} /> Về prompt của kịch bản</button>}
                  </span>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompts((p) => ({ ...p, [asset.name]: e.target.value }))}
                    rows={5}
                    placeholder="Mô tả ảnh cần tạo. Prompt lấy từ tab Ảnh tham chiếu của xlsx, sửa được tại đây."
                    className="mt-1.5 w-full resize-y rounded-lg border border-line-strong bg-surface px-3 py-2 font-mono text-[13px] text-fg leading-relaxed outline-none transition focus:border-accent"
                  />
                </label>
                <div className="flex flex-wrap items-end gap-3">
                  <label className="text-[11.5px] text-muted">Model
                    <select value={mk} onChange={(e) => setMk(e.target.value as ImageModelKey)} className="mt-1 block h-9 rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-fg">
                      {IMAGE_MODELS.map((m) => <option key={m.key} value={m.key}>{m.label} · {usd(m.price)}/ảnh</option>)}
                    </select>
                  </label>
                  <label className="text-[11.5px] text-muted">Tỉ lệ
                    <select value={ratio} onChange={(e) => setRatios((r) => ({ ...r, [asset.name]: e.target.value }))} className="mt-1 block h-9 rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-fg">
                      {RATIOS.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </label>
                  <label className="text-[11.5px] text-muted">Số ảnh
                    <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-1 block h-9 rounded-lg border border-line-strong bg-surface px-2.5 text-[13px] text-fg">
                      {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <div className="ml-auto flex items-center gap-3">
                    <span className="text-[12.5px] text-muted">≈ <b className="font-semibold text-fg">{usd(count * PRICE)}</b></span>
                    <Btn variant="primary" icon={progress ? Loader2 : Wand2} disabled={!!progress || !!blockReason || !prompt.trim()} onClick={() => void run()}>Tạo {count} ảnh</Btn>
                  </div>
                </div>
                <p className="text-[11.5px] leading-snug text-subtle">{model.label}, khoảng {usd(PRICE)} mỗi ảnh. {model.note}</p>
              </div>
            </Card>

            <Card title={`Ứng viên · ${cands.length}`} desc="Ảnh vừa tạo, chưa dùng. Chọn ảnh ưng ý làm ảnh tài sản.">
              {cands.length === 0 ? (
                <p className="px-5 pb-5 text-[13px] text-muted">Chưa có ảnh nào. Bấm “Tạo ảnh” ở trên.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 px-5 pb-5 md:grid-cols-2">
                  {cands.map((c) => (
                    <div key={c.key} className="surface rounded-xl p-2">
                      <button type="button" onClick={() => setView({ key: c.key, name: asset.name })} className="group relative block w-full" aria-label="Xem ảnh">
                        <Pic k={c.key} name={asset.name} fit="contain" className="max-h-[420px] min-h-[180px] w-full rounded-lg bg-black/40" />
                        <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100"><Eye size={11} /> Xem</span>
                      </button>
                      <div className="mt-2 flex gap-1.5">
                        <Btn size="sm" variant="primary" icon={Check} className="flex-1" onClick={() => use(c.key)}>Dùng ảnh này</Btn>
                        <Btn size="sm" variant="ghost" icon={Trash2} aria-label="Xóa khỏi danh sách" title="Xóa khỏi danh sách (file vẫn nằm trên R2)" onClick={() => removeCandidate(asset.name, c.key)} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {view && <ImageLightbox imageKey={view.key} name={view.name} onClose={() => setView(null)} />}
      <BusyOverlay show={!!progress} title={`Đang tạo ảnh ${progress?.name ?? ""}`} desc={progress ? `Ảnh ${progress.i}/${progress.n}. Seedream đang vẽ, mất vài chục giây mỗi ảnh. Đừng đóng trang.` : undefined} />
    </Page>
  );
}
