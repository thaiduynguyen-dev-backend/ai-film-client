"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Plus } from "lucide-react";
import { Btn } from "./ui";
import { useToast } from "./Toast";
import LogoField from "./LogoField";
import { uploadAssetImage } from "@/lib/assetImages";
import { useWorkspace, type Project } from "@/lib/workspace";

/** Hộp thoại tạo dự án mới, dùng ở bộ chọn dự án và ở trang Tất cả dự án. */
/** `initial` chỉ có tác dụng khi hộp được dựng mới (đổi `key` ở nơi gọi để điền lại). */
export default function NewProjectDialog({ open, onClose, onCreated, initial }: { open: boolean; onClose: () => void; onCreated?: (p: Project) => void; initial?: { name?: string; note?: string; ratio?: Project["ratio"] } }) {
  const { create, update } = useWorkspace();
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? "");
  const [ratio, setRatio] = useState<Project["ratio"]>(initial?.ratio ?? "9:16");
  const [count, setCount] = useState(10);
  const [note, setNote] = useState(initial?.note ?? "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open || typeof document === "undefined") return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    const p = create({ name, ratio, episodeCount: count, note });
    // Logo cần mã dự án nên tải lên sau khi tạo. Lỗi tải logo không làm mất dự án vừa tạo.
    let logoNote = "";
    if (logoFile) {
      try {
        const r = await uploadAssetImage(p.id, "Logo", logoFile);
        update(p.id, { name: p.name, ratio: p.ratio, episodeCount: p.episodes.length, note: p.note, logoKey: r.key });
      } catch (err) {
        logoNote = ` Chưa tải được logo (${(err as Error).message}), thêm lại ở Sửa dự án.`;
      }
    }
    setName("");
    setNote("");
    setLogoFile(null);
    setSaving(false);
    onClose();
    toast({ title: `Đã tạo dự án ${p.name}`, desc: `${p.episodes.length} tập, tỉ lệ ${p.ratio}. Bắt đầu bằng nhập kịch bản.${logoNote}`, tone: logoNote ? "warn" : "success" });
    onCreated?.(p);
  };

  return createPortal(
    <div className="overlay-in fixed inset-0 z-[80] flex items-start justify-center bg-[rgb(10_12_24/0.45)] px-4 pt-[14vh] backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="palette-in w-full max-w-[460px] rounded-2xl border border-line-strong bg-surface p-5 shadow-[0_40px_90px_-30px_rgb(10_12_24/0.6)]"
        role="dialog"
        aria-label="Tạo dự án mới"
      >
        <h3 className="text-[16px] font-semibold">Tạo dự án mới</h3>
        <p className="mt-1 text-[13px] text-muted">Dự án mới bắt đầu trống. Bước đầu tiên là nhập kịch bản.</p>

        <label className="mt-4 block">
          <span className="mb-1.5 block text-[13px] font-medium">Tên dự án</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tên phim"
            className="h-10 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-[14px] outline-none placeholder:text-subtle focus:border-accent"
          />
        </label>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Tỉ lệ khung</span>
            <select value={ratio} onChange={(e) => setRatio(e.target.value as Project["ratio"])} className="h-10 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-[14px] outline-none focus:border-accent">
              <option value="9:16">9:16 (dọc)</option>
              <option value="16:9">16:9 (ngang)</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium">Số tập</span>
            <input
              type="number"
              min={1}
              max={60}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-[14px] outline-none focus:border-accent"
            />
          </label>
        </div>

        <LogoField name={name} file={logoFile} removed={false} onPick={setLogoFile} onRemove={() => setLogoFile(null)} />

        <label className="mt-4 block">
          <span className="mb-1.5 block text-[13px] font-medium">Mô tả (tùy chọn)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="Thể loại, giọng điệu, ghi chú cho team…"
            className="w-full resize-none rounded-lg border border-line-strong bg-surface-2 p-3 text-[14px] outline-none placeholder:text-subtle focus:border-accent"
          />
        </label>

        <div className="mt-5 flex justify-end gap-2">
          <Btn type="button" onClick={onClose}>Hủy</Btn>
          <Btn type="submit" variant="primary" icon={Plus} disabled={!name.trim() || saving}>{saving ? "Đang tạo…" : "Tạo dự án"}</Btn>
        </div>
      </form>
    </div>,
    document.body,
  );
}
