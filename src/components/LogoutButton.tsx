"use client";

import { LogOut } from "lucide-react";
import { GOOGLE_MODE, firebaseSignOut } from "@/lib/firebase";

export default function LogoutButton() {
  const logout = async () => {
    if (GOOGLE_MODE) await firebaseSignOut();
    try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
    // Cố ý điều hướng cứng (không dùng router): xóa sạch cache client của các trang đã đăng nhập,
    // tránh việc nhấn Back còn thấy nội dung cũ.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/login");
  };
  return (
    <button onClick={logout} title="Đăng xuất" aria-label="Đăng xuất" className="rounded-md p-1.5 text-subtle transition hover:bg-surface-3 hover:text-fg">
      <LogOut size={16} />
    </button>
  );
}
