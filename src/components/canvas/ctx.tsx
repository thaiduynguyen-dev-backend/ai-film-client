"use client";

import { createContext, useContext } from "react";
import type { ClipView, NameInfo } from "@/lib/canvasGraph";
import type { CustomNode } from "@/lib/canvasState";

/** Dữ liệu động mà các node đọc (node chỉ giữ tên hoặc mã, để kéo thả không bị ghi đè). */
export type CanvasCtxValue = {
  names: Map<string, NameInfo>;
  views: Map<string, ClipView>;
  /** Clip đang mở ở bảng bên phải */
  open: string | null;
  /** Tài sản và giọng clip đang mở dùng */
  related: Set<string>;
  openClip: (id: string) => void;
  pickImage: (name: string) => void;
  approve: (name: string) => void;
  /** Tạo (hoặc tạo lại) ảnh tài sản bằng Seedream từ prompt ảnh của kịch bản */
  genImage: (name: string) => void;
  /** Agent viết prompt ảnh từ kịch bản rồi hỏi xác nhận để Seedream tạo ảnh */
  aiImage: (name: string) => void;
  send: (id: string) => void;
  busy: string | null;
  /** Node bạn tự tạo, theo id */
  custom: Map<string, CustomNode>;
  pickAudio: (name: string) => void;
  /** Mở hộp cắt ngắn audio của giọng */
  trimAudio: (name: string) => void;
  /** Đổi tên tham chiếu; trả về lý do nếu không đổi được, hoặc null nếu xong */
  rename: (name: string, next: string) => string | null;
  setText: (id: string, text: string) => void;
  removeCustom: (id: string) => void;
  /** Tên tài sản hoặc giọng đang nằm dưới ảnh/audio bạn kéo (để tô sáng chỗ sẽ thả vào) */
  dropTarget: string | null;
  /** Mở hộp thoại tạo ảnh khác (Seedream) từ ảnh của tài sản hoặc node ảnh này */
  variantOf: (name: string) => void;
  /** Tên các node ảnh đang được Seedream tạo (hiện hiệu ứng đang tạo) */
  genNames: Set<string>;
};

export const CanvasCtx = createContext<CanvasCtxValue | null>(null);

export function useCanvas(): CanvasCtxValue {
  const v = useContext(CanvasCtx);
  if (!v) throw new Error("useCanvas phải nằm trong CanvasCtx");
  return v;
}
