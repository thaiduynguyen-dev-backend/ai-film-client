"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { Btn } from "./ui";
import ProjectLogo from "./ProjectLogo";
import { checkImage } from "@/lib/assetImages";
import { useHealth } from "@/lib/health";

/**
 * Chọn ảnh logo cho dự án. Chỉ giữ ảnh đã chọn trong bộ nhớ; ảnh được tải lên R2 khi bấm Lưu hoặc Tạo.
 * Nhận PNG, JPG, WEBP dưới 30 MB (chưa nhận SVG).
 */
export default function LogoField({ name, currentKey, file, removed, onPick, onRemove }: {
  name: string;
  currentKey?: string | null;
  file: File | null;
  removed: boolean;
  onPick: (f: File | null) => void;
  onRemove: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState("");
  const { health, failed } = useHealth();
  const blockReason = failed ? "không kết nối được backend" : health && !health.r2 ? "server chưa cấu hình R2" : "";

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    const why = await checkImage(f, { skipDims: true });
    if (why) { setProblem(`${f.name}: ${why}`); return; }
    setProblem("");
    onPick(f);
  };

  const hasLogo = !!file || (!!currentKey && !removed);

  return (
    <div className="mt-4">
      <span className="mb-1.5 block text-[13px] font-medium">Logo dự án (tùy chọn)</span>
      <div className="flex items-center gap-3.5">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Logo đã chọn" className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain ring-1 ring-black/10" />
        ) : (
          <ProjectLogo project={{ name: name || "?", logoKey: removed ? null : currentKey }} size={64} />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <Btn type="button" size="sm" icon={ImagePlus} disabled={!!blockReason} onClick={() => input.current?.click()}>{hasLogo ? "Đổi ảnh" : "Chọn ảnh"}</Btn>
            {hasLogo && <Btn type="button" size="sm" variant="ghost" icon={Trash2} onClick={() => { onPick(null); onRemove(); setProblem(""); }}>Bỏ logo</Btn>}
            <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void pick(f); }} />
          </div>
          <p className={`mt-1.5 text-[11.5px] leading-snug ${problem || blockReason ? "text-err" : "text-subtle"}`}>
            {problem || (blockReason ? `Chưa tải logo lên được: ${blockReason}.` : "PNG, JPG hoặc WEBP, tối đa 30 MB. Logo vuông hiển thị đẹp nhất.")}
          </p>
        </div>
      </div>
    </div>
  );
}
