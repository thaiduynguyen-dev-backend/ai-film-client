"use client";

import { useCallback, useSyncExternalStore } from "react";

export type ImageModelKey = "5.0-lite" | "4.5" | "4.0";

/** Các model Seedream chọn được. Giá mỗi ảnh theo bảng giá BytePlus (USD); ảnh lỗi hoặc bị chặn không tính. */
export const IMAGE_MODELS: { key: ImageModelKey; label: string; price: number; note: string }[] = [
  { key: "5.0-lite", label: "Seedream 5.0 lite", price: 0.035, note: "Mặc định. Ảnh mặt người được Seedance tin cậy (cùng tài khoản, trong 30 ngày), ít bị chặn hơn ảnh tải lên." },
  { key: "4.5", label: "Seedream 4.5", price: 0.04, note: "Chi tiết và bám prompt tốt hơn 4.0. Chưa kiểm chứng việc Seedance có tin cậy ảnh mặt người của bản này, có thể bị chặn nhiều hơn 5.0." },
  { key: "4.0", label: "Seedream 4.0", price: 0.03, note: "Rẻ nhất. Chưa kiểm chứng việc Seedance có tin cậy ảnh mặt người của bản này, có thể bị chặn nhiều hơn 5.0." },
];

export const imageModel = (k: string) => IMAGE_MODELS.find((m) => m.key === k) ?? IMAGE_MODELS[0];

const KEY = "afs-image-model";
const EVENT = "afs-image-model-change";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const read = () => {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
};

/** Model ảnh đang chọn (nhớ trên máy này, dùng chung cho mọi nơi tạo ảnh). */
export function useImageModel(): [ImageModelKey, (k: ImageModelKey) => void] {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  const set = useCallback((k: ImageModelKey) => {
    try { localStorage.setItem(KEY, k); } catch { /* bị chặn lưu thì chỉ giữ tới khi tải lại */ }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [imageModel(raw).key, set];
}
