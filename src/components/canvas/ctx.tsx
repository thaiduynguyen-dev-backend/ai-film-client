"use client";

import { createContext, useContext } from "react";
import type { ClipView, NameInfo } from "@/lib/canvasGraph";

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
  send: (id: string) => void;
  busy: string | null;
};

export const CanvasCtx = createContext<CanvasCtxValue | null>(null);

export function useCanvas(): CanvasCtxValue {
  const v = useContext(CanvasCtx);
  if (!v) throw new Error("useCanvas phải nằm trong CanvasCtx");
  return v;
}
