"use client";

import { useEffect, useState } from "react";
import { GOOGLE_MODE } from "./firebase";

export type Me = { id: string; email: string; name: string | null; photoUrl: string | null; role: "admin" | "editor" | "reviewer"; hasPassword?: boolean };

export const ROLE_LABEL: Record<Me["role"], string> = { admin: "Admin", editor: "Editor", reviewer: "Reviewer" };

/** Người đang đăng nhập (lấy từ backend). Chế độ mock hoặc chưa tải xong thì trả null. */
export function useMe(): Me | null {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    if (!GOOGLE_MODE) return;
    let alive = true;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (alive && d?.user) setMe(d.user); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return me;
}
