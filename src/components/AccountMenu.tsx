"use client";

import Link from "next/link";
import { BookOpen, KeyRound, LogOut, Moon, Sun, Users } from "lucide-react";
import { GOOGLE_MODE, firebaseSignOut } from "@/lib/firebase";
import { useMe } from "@/lib/me";

const THEME = "afs-theme";

export function toggleTheme() {
  const root = document.documentElement;
  const next = root.dataset.theme === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try { localStorage.setItem(THEME, next); } catch {}
}

export async function signOut() {
  if (GOOGLE_MODE) await firebaseSignOut();
  try { await fetch("/api/auth/logout", { method: "POST" }); } catch {}
  // Cố ý điều hướng cứng để xóa sạch cache client của trang đã đăng nhập.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/login");
}

const row = "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13.5px] hover:bg-surface-3";

/** Các mục của menu tài khoản/cài đặt, dùng chung cho sidebar trang chủ và thanh trên của workspace. */
export default function AccountMenuItems({ onClose, onPassword }: { onClose: () => void; onPassword: () => void }) {
  const me = useMe();
  const real = GOOGLE_MODE && !!me;
  return (
    <>
      <button role="menuitem" onClick={() => { toggleTheme(); onClose(); }} className={row}><Sun size={15} className="theme-sun" /><Moon size={15} className="theme-moon" />Đổi giao diện sáng/tối</button>
      <Link role="menuitem" href="/guide" onClick={onClose} className={row}><BookOpen size={15} />Hướng dẫn</Link>
      {real && me.role === "admin" && <Link role="menuitem" href="/admin/users" onClick={onClose} className={row}><Users size={15} />Quản lý người dùng</Link>}
      {real && <button role="menuitem" onClick={() => { onClose(); onPassword(); }} className={row}><KeyRound size={15} />Đổi mật khẩu</button>}
      <div className="my-1 h-px bg-line" />
      <button role="menuitem" onClick={signOut} className={`${row} text-err`}><LogOut size={15} />Đăng xuất</button>
    </>
  );
}
