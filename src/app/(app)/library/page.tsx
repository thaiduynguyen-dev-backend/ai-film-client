"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, Eye, ExternalLink, ImageIcon, Loader2, Mic, RotateCw, Search } from "lucide-react";
import ImageLightbox from "@/components/ImageLightbox";
import { useToast } from "@/components/Toast";
import { useAssetUrl } from "@/lib/assetImages";
import { ARK_STATUS, useArkAssets, type ArkAssetRow } from "@/lib/arkAssets";
import { downloadUrl, extOf } from "@/lib/download";
import { useLibrary, type LibItem } from "@/lib/library";
import { markOpened } from "@/lib/recent";
import { useWorkspace } from "@/lib/workspace";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();
const TYPES = ["Tất cả", "Nhân vật", "Trang phục", "Đạo cụ", "Giấy tờ", "Địa điểm", "Giọng"];

function Card({ item, onView, onOpen }: { item: LibItem; onView: () => void; onOpen: () => void }) {
  const toast = useToast();
  const url = useAssetUrl(item.file.key);
  const dl = async () => {
    if (!url) return;
    const ok = await downloadUrl(url, `${item.name}.${extOf(item.file.fileName, item.kind === "voice" ? "mp3" : "png")}`);
    if (!ok) toast({ title: "Đã mở file ở tab mới", desc: "Máy chủ lưu trữ không cho tải trực tiếp, hãy lưu file từ tab vừa mở.", tone: "error" });
  };
  const btn = "grid h-8 w-8 place-items-center rounded-lg bg-black/60 text-white backdrop-blur transition hover:bg-black/80";
  return (
    <div className="group overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-line-strong">
      <div className="relative aspect-[3/4] w-full bg-surface-3">
        {item.kind === "voice" ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-4">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-accent/15 text-accent"><Mic size={26} /></span>
            {url ? <audio src={url} controls preload="none" className="w-full" /> : <span className="text-[12px] text-subtle">Đang tải…</span>}
          </div>
        ) : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={item.name} className="h-full w-full cursor-zoom-in object-cover" onClick={onView} />
        ) : (
          <div className="shimmer h-full w-full" />
        )}
        <div className="absolute right-2 top-2 flex gap-1.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
          {item.kind === "image" && <button onClick={onView} aria-label="Xem ảnh" title="Xem ảnh" className={btn}><Eye size={15} /></button>}
          <button onClick={dl} disabled={!url} aria-label="Tải xuống" title="Tải xuống" className={btn}><Download size={15} /></button>
          <button onClick={onOpen} aria-label="Mở ở dự án" title="Mở ở dự án" className={btn}><ExternalLink size={15} /></button>
        </div>
      </div>
      <div className="px-3.5 pb-3.5 pt-3">
        <div className="truncate font-mono text-[14px] font-semibold">{item.name}</div>
        <div className="mt-0.5 truncate text-[12px] text-muted">{item.type} · {item.status}</div>
        <div className="mt-0.5 truncate text-[11.5px] text-subtle">{item.projectName} · {item.episode}</div>
      </div>
    </div>
  );
}

/** Một asset đã đăng ký BytePlus: ảnh hoặc audio dùng làm tham chiếu bằng asset://ID */
function ArkCard({ row, projectName, onView, onRetry }: { row: ArkAssetRow; projectName: string; onView: () => void; onRetry: () => void }) {
  const toast = useToast();
  const url = useAssetUrl(row.r2Key);
  const st = ARK_STATUS[row.status] ?? { label: row.status, tone: "text-muted" };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`asset://${row.assetId}`); toast({ title: "Đã chép asset-id", desc: `asset://${row.assetId}`, tone: "success" }); } catch { toast({ title: "Không chép được", tone: "error" }); }
  };
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative aspect-square w-full bg-surface-3">
        {row.assetType === "Audio" ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-4">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent/15 text-accent"><Mic size={22} /></span>
            {url && <audio src={url} controls preload="none" className="w-full" />}
          </div>
        ) : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={row.name} className="h-full w-full cursor-zoom-in object-cover" onClick={onView} />
        ) : <div className="shimmer h-full w-full" />}
        {row.status === "Processing" && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-white"><Loader2 size={11} className="animate-spin" /> Đang xử lý</span>}
      </div>
      <div className="px-3.5 pb-3.5 pt-3">
        <div className="truncate font-mono text-[14px] font-semibold">{row.name}</div>
        <div className={`mt-0.5 truncate text-[12px] ${st.tone}`}>{st.label}</div>
        {row.assetId && (
          <button onClick={copy} title="Chép asset://ID" className="mt-1.5 flex w-full items-center gap-1.5 rounded-md bg-surface-2 px-2 py-1 text-left font-mono text-[10.5px] text-muted hover:text-accent">
            <Copy size={11} className="shrink-0" /> <span className="truncate">{row.assetId}</span>
          </button>
        )}
        {row.error && <p className="mt-1.5 line-clamp-3 text-[11px] text-err" title={row.error}>{row.error}</p>}
        {(row.status === "Error" || row.status === "Failed") && (
          <button onClick={onRetry} className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] text-accent hover:underline"><RotateCw size={11} /> Đăng ký lại</button>
        )}
        <div className="mt-1 truncate text-[11.5px] text-subtle">{projectName}</div>
      </div>
    </div>
  );
}

/** Thư viện tài nguyên toàn cục: ảnh tài sản và giọng của mọi dự án, một chỗ để xem, tải, mở lại. */
export default function Library() {
  const router = useRouter();
  const { projects, select } = useWorkspace();
  const items = useLibrary();
  const [type, setType] = useState("Tất cả");
  const [proj, setProj] = useState("all");
  const [q, setQ] = useState("");
  const [view, setView] = useState<LibItem | null>(null);
  const ark = useArkAssets();
  const [arkView, setArkView] = useState<ArkAssetRow | null>(null);

  const shown = useMemo(
    () => items.filter((i) => (type === "Tất cả" || i.type === type) && (proj === "all" || i.projectId === proj) && (!q || norm(`${i.name} ${i.projectName}`).includes(norm(q)))),
    [items, type, proj, q],
  );
  const count = (t: string) => (t === "Tất cả" ? items : items.filter((i) => i.type === t)).length;
  const open = (i: LibItem) => { markOpened(i.projectId); select(i.projectId, i.episode); router.push("/prepare/assets"); };

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pb-16 pt-8 sm:px-8 sm:pt-12 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold sm:text-[30px] tracking-[-0.02em]">Thư viện tài nguyên</h1>
          <p className="mt-1 text-[13.5px] text-muted">Ảnh tài sản và giọng của mọi dự án. {items.length} mục.</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:flex-nowrap">
          <select value={proj} onChange={(e) => setProj(e.target.value)} className="h-10 min-w-0 max-w-full flex-1 rounded-xl border border-line bg-surface px-3 text-[13.5px] outline-none focus:border-accent/60 sm:flex-none" aria-label="Lọc theo dự án">
            <option value="all">Mọi dự án</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <label className="flex h-10 w-full items-center sm:w-[240px] gap-2 rounded-xl border border-line bg-surface px-3 text-subtle focus-within:border-accent/60">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên tài sản…" className="w-full bg-transparent text-[14px] text-fg outline-none placeholder:text-subtle" />
          </label>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-1.5" role="tablist" aria-label="Loại tài nguyên">
        {TYPES.map((t) => (
          <button key={t} role="tab" aria-selected={type === t} onClick={() => setType(t)} className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${type === t ? "bg-accent text-accent-ink" : "bg-surface-2 text-muted hover:text-fg"}`}>
            {t} <span className="opacity-70">{count(t)}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-20 flex flex-col items-center gap-3 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-2 text-subtle"><ImageIcon size={26} /></span>
          <p className="text-[14px] text-muted">{items.length === 0 ? "Chưa có ảnh hoặc giọng nào. Tải ảnh ở bước Tài sản và giọng của một dự án, chúng sẽ hiện ở đây." : "Không có mục nào khớp bộ lọc."}</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {shown.map((i) => <Card key={i.id} item={i} onView={() => setView(i)} onOpen={() => open(i)} />)}
        </div>
      )}
      {ark.enabled && (
        <section className="mt-12">
          <h2 className="text-[18px] font-semibold tracking-tight">Asset BytePlus</h2>
          <p className="mt-1 text-[13px] text-muted">Mọi ảnh và audio tải lên đều tự đăng ký lên thư viện asset của BytePlus. Asset ở trạng thái &ldquo;Dùng được&rdquo; sẽ được gửi bằng <span className="font-mono text-[12px]">asset://ID</span> làm tham chiếu khi tạo clip.</p>
          {ark.items.length === 0 ? (
            <p className="mt-6 text-[13.5px] text-muted">Chưa có asset nào. Tải ảnh lên canvas hoặc bước Tài sản, asset sẽ hiện ở đây.</p>
          ) : (
            <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {ark.items.filter((r) => proj === "all" || r.projectId === proj).filter((r) => !q || norm(r.name).includes(norm(q))).map((r) => (
                <ArkCard key={r.id} row={r} projectName={projects.find((p) => p.id === r.projectId)?.name ?? r.projectId} onView={() => setArkView(r)} onRetry={() => void ark.retry(r.id)} />
              ))}
            </div>
          )}
        </section>
      )}
      {ark.enabled === false && (
        <p className="mt-10 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[12.5px] text-muted">Chưa bật thư viện asset BytePlus: máy chủ cần BYTEPLUS_ACCESS_KEY và BYTEPLUS_SECRET_KEY (khóa IAM, không phải ARK_API_KEY). Ảnh tải lên vẫn lưu và dùng được như cũ.</p>
      )}
      {arkView && <ImageLightbox imageKey={arkView.r2Key} name={arkView.name} onClose={() => setArkView(null)} />}
      {view && <ImageLightbox imageKey={view.file.key} name={view.name} onClose={() => setView(null)} />}
    </div>
  );
}
