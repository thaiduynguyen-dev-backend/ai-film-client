"use client";

import { useEffect } from "react";
import { GOOGLE_MODE, exchangeSession, watchToken } from "@/lib/firebase";

/**
 * Chế độ Google: mỗi khi Firebase làm mới ID token (khoảng mỗi giờ), gửi token mới cho backend
 * để cookie phiên không hết hạn khi đang làm việc. Lần gọi đầu khi vừa mở trang được bỏ qua.
 */
export default function AuthSync() {
  useEffect(() => {
    if (!GOOGLE_MODE) return;
    let first = true;
    return watchToken(async (u) => {
      if (first) { first = false; return; }
      if (u) await exchangeSession(await u.getIdToken());
    });
  }, []);
  return null;
}
