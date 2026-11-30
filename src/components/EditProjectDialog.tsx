"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Save, Trash2 } from "lucide-react";
import { Btn } from "./ui";
import { useToast } from "./Toast";
import LogoField from "./LogoField";
import { uploadAssetImage } from "@/lib/assetImages";
import { episodeSummary } from "@/lib/portfolio";
import { useAllImports } from "@/lib/scriptImport";
import { useWorkspace, type Project } from "@/lib/workspace";

function Form({ project, onClose }: { project: Project; onClose: () => void }) {
  const { update, remove, isBase } = useWorkspace();
  const imports = useAllImports();
  const toast = useToast();
  const [name, setName] = useState(project.name);
  const [ratio, setRatio] = useState<Project["ratio"]>(project.ratio);
  const [count, setCount] = useState(project.episodes.length);
  const [note, setNote] = useState(project.note ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Không cho giảm số tập xuống dưới tập đã có dữ liệu
  const used = project.episodes.map((ep, i) => (episodeSummary(project, ep, imports).state !== "todo" ? i + 1 : 0));
  const minEp = Math.max(1, ...used);
  const countOk = Number.isFinite(count) && count >= minEp && count <= 60;
  const canSave = name.trim().length > 0 && countOk;
  const base = isBase(project.id);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave || saving) return;
    setSaving(true);
    // Logo: tải ảnh mới lên R2 trước, rồi mới lưu thông tin (lỗi tải thì giữ nguyên hộp để thử lại)
    let logoKey: string | null | undefined;
    try {
      if (logoFile) logoKey = (await uploadAssetImage(project.id, "Logo", logoFile)).key;
      else if (logoRemoved) logoKey = null;
    } catch (err) {
      toast({ title: "Không tải được logo", desc: (err as Error).message, tone: "error" });
      setSaving(false);
      return;
    }
    update(project.id, { name, ratio, episodeCount: count, note, logoKey });
    toast({ title: "Đã lưu thông tin dự án", desc: `${name.trim()} · ${count} tập · ${ratio}` });
    onClose();
  };

  const doDelete = () => {
    if (remove(project.id)) {
      toast({ title: `Đã xóa dự án ${project.name}`, desc: "Kịch bản đã nhập của dự án cũng bị xóa.", tone: "warn" });
      onClose();
    }
  };

  return (
    <div className="overlay-in fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-[rgb(10_12_24/0.45)] px-4 py-[10vh] backdrop-blur-sm" onMouseDown={onClose}>
      <form
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        className="palette-in w-full max-w-[500px] rounded-2xl border border-line-strong bg-surface p-5 shadow-[0_40px_90px_-30px_rgb(10_12_24/0.6)]"
        role="dialog"
        aria-label="Sửa thông tin dự án"
      >
        <h3 className="text-[16px] font-semibold">Sửa thông tin dự án</h3>
        <p className="mt-1 text-[13px] text-muted">
          {base ? "Dự án có sẵn: sửa được thông tin nhưng không xóa được." : "Thay đổi áp dụng ngay cho toàn bộ ứng dụng."}
        </p>

        <label className="mt-4 block">
          <span className="mb-1.5 block text-[13px] font-medium">Tên dự án</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={`h-10 w-full rounded-lg border bg-surface-2 px-3 text-[14px] outline-none focus:border-accent ${name.trim() ? "border-line-strong" : "border-err/60"}`}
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
              min={minEp}
              max={60}
              value={Number.isFinite(count) ? count : ""}
              onChange={(e) => setCount(e.target.value === "" ? NaN : Number(e.target.value))}
              className={`h-10 w-full rounded-lg border bg-surface-2 px-3 text-[14px] outline-none focus:border-accent ${countOk ? "border-line-strong" : "border-err/60"}`}
            />
          </label>
        </div>
        {minEp > 1 || !countOk ? (
          <p className={`mt-1.5 text-[12px] ${countOk ? "text-subtle" : "text-err"}`}>
            Tối thiểu {minEp} tập{minEp > 1 ? ` vì tập T${minEp} đã có dữ liệu` : ""}, tối đa 60.
          </p>
        ) : null}

        <LogoField name={name} currentKey={project.logoKey} file={logoFile} removed={logoRemoved} onPick={(f) => { setLogoFile(f); if (f) setLogoRemoved(false); }} onRemove={() => setLogoRemoved(true)} />

        <label className="mt-4 block">
          <span className="mb-1.5 block text-[13px] font-medium">Mô tả (tùy chọn)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="Thể loại, giọng điệu, ghi chú cho team…"
            className="w-full resize-none rounded-lg border border-line-strong bg-surface-2 p-3 text-[14px] outline-none placeholder:text-subtle focus:border-accent"
          />
        </label>

        {!base && (
          <div className="mt-5 rounded-xl border border-err/25 bg-err/5 p-3.5">
            {!confirmDelete ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-medium">Xóa dự án</div>
                  <div className="text-[12px] text-muted">Xóa dự án này khỏi danh sách.</div>
                </div>
                <Btn type="button" variant="danger" size="sm" icon={Trash2} onClick={() => setConfirmDelete(true)}>Xóa</Btn>
              </div>
            ) : (
              <div>
                <div className="flex items-start gap-2 text-[13px]">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0 text-err" />
                  <span>Xóa dự án <b>{project.name}</b>? Thao tác này không hoàn tác được.</span>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <Btn type="button" size="sm" onClick={() => setConfirmDelete(false)}>Giữ lại</Btn>
                  <Btn type="button" variant="danger" size="sm" icon={Trash2} onClick={doDelete}>Xóa vĩnh viễn</Btn>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <Btn type="button" onClick={onClose}>Hủy</Btn>
          <Btn type="submit" variant="primary" icon={Save} disabled={!canSave || saving}>{saving ? "Đang lưu…" : "Lưu thay đổi"}</Btn>
        </div>
      </form>
    </div>
  );
}

/** Hộp thoại sửa thông tin dự án. Truyền id dự án để mở, null để đóng. */
export default function EditProjectDialog({ projectId, onClose }: { projectId: string | null; onClose: () => void }) {
  const { projects } = useWorkspace();
  const project = projectId ? projects.find((p) => p.id === projectId) : undefined;
  if (!project || typeof document === "undefined") return null;
  return createPortal(<Form key={project.id} project={project} onClose={onClose} />, document.body);
}
