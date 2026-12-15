"use client";

import { useCallback, useState } from "react";
import { useAlert, useConfirm } from "./ConfirmDialog";
import { useToast } from "./Toast";
import { generateAssetImage } from "@/lib/assetImages";
import { imageModel, priceText, useImageModel } from "@/lib/imageModels";
import type { Asset } from "@/lib/domain";
import { useImportedScript } from "@/lib/scriptImport";
import { useWorkspace } from "@/lib/workspace";

/**
 * Tạo ảnh tài sản bằng Seedream từ prompt ảnh của kịch bản, dùng chung cho trang Tài sản và Canvas.
 * Trả về hàm generate và tập tên các tài sản đang được tạo. Không chặn trang: bấm tạo nhiều ảnh cùng lúc được, mỗi thẻ tự hiện đang tạo.
 * Ảnh do model BytePlus tạo nên ít bị chặn "mặt người thật" hơn ảnh tải lên.
 */
export function useGenerateAsset(): { generate: (a: Pick<Asset, "name" | "prompt" | "ratio" | "image">) => Promise<void>; generating: ReadonlySet<string> } {
  const { project } = useWorkspace();
  const { setAssetImage } = useImportedScript();
  const toast = useToast();
  const ask = useConfirm();
  const alertErr = useAlert();
  const [generating, setGenerating] = useState<ReadonlySet<string>>(() => new Set());
  const mark = (name: string, on: boolean) => setGenerating((s) => { const n = new Set(s); if (on) n.add(name); else n.delete(name); return n; });
  const [modelKey] = useImageModel();

  const generate = useCallback(async (a: Pick<Asset, "name" | "prompt" | "ratio" | "image">) => {
    if (!a.prompt) { toast({ title: `${a.name} chưa có prompt ảnh`, desc: "File xlsx cần có prompt ảnh ở tab Ảnh tham chiếu.", tone: "warn" }); return; }
    const ok = await ask({
      title: `Tạo ảnh ${a.name} bằng ${imageModel(modelKey).label}?`,
      desc: a.image ? "Ảnh mới thay ảnh hiện tại và quay về trạng thái Chờ duyệt." : "Ảnh tạo từ prompt ảnh trong kịch bản, tốn tiền thật.",
      tone: "danger",
      rows: [{ label: "Tài sản", value: a.name }, { label: "Model", value: imageModel(modelKey).label }, { label: "Tỉ lệ", value: a.ratio }],
      amount: priceText(imageModel(modelKey).price),
      detail: a.prompt,
      note: "Ảnh lỗi hoặc bị chặn kiểm duyệt thì không tính phí. Mất khoảng vài chục giây.",
      confirmLabel: "Tạo ảnh",
    });
    if (!ok) return;
    if (generating.has(a.name)) return;
    mark(a.name, true);
    const prompt = a.prompt;
    // Hàm trả về ngay sau khi bạn xác nhận; ảnh tạo nền, nhiều ảnh chạy song song
    void (async () => {
    try {
      const r = await generateAssetImage(project.id, a.name, prompt, a.ratio, modelKey);
      setAssetImage(a.name, { key: r.key, fileName: `${a.name}-seedream.png` });
      toast({ title: `Đã tạo ảnh ${a.name}`, desc: "Ảnh ở trạng thái Chờ duyệt. Xem rồi duyệt.", tone: "success" });
    } catch (e) {
      void alertErr({ title: `Không tạo được ảnh ${a.name}`, desc: "BytePlus hoặc máy chủ từ chối. Không bị tính phí.", detail: (e as Error).message });
    } finally {
      mark(a.name, false);
    }
    })();
  }, [project.id, setAssetImage, toast, ask, alertErr, modelKey, generating]);

  return { generate, generating };
}
