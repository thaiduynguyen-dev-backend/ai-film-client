"use client";

import { useCallback, useEffect, useState } from "react";

/** Một asset đã đăng ký lên thư viện asset của BytePlus (server tự đăng ký mọi ảnh/audio tải lên). */
export type ArkAssetRow = {
  id: string;
  projectId: string;
  name: string;
  r2Key: string;
  assetType: "Image" | "Audio" | "Video" | string;
  assetId: string;
  /** Processing | Active | Failed | Error */
  status: string;
  error: string;
  createdAt: string;
};

/** Danh sách asset BytePlus. Còn asset đang xử lý thì hỏi lại mỗi 6 giây. */
export function useArkAssets() {
  const [items, setItems] = useState<ArkAssetRow[]>([]);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/ark/assets", { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.message || `máy chủ trả lỗi ${res.status}`);
      setItems(body.items ?? []);
      setEnabled(!!body.enabled);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);
  const pending = items.some((i) => i.status === "Processing");
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => void load(), 6000);
    return () => clearInterval(t);
  }, [pending, load]);

  const retry = async (id: string) => {
    await fetch(`/api/ark/assets/${id}/retry`, { method: "POST" });
    await load();
  };
  return { items, enabled, error, reload: load, retry };
}

export const ARK_STATUS: Record<string, { label: string; tone: string }> = {
  Active: { label: "Dùng được", tone: "text-ok" },
  Processing: { label: "Đang xử lý", tone: "text-warn" },
  Failed: { label: "BytePlus từ chối", tone: "text-err" },
  Error: { label: "Chưa đăng ký được", tone: "text-err" },
};
