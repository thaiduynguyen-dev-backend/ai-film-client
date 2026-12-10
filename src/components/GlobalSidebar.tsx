"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, ChevronsUpDown, FolderKanban, Home, Images, PanelLeftClose, PanelLeftOpen, UserRound, Wallet } from "lucide-react";
import { Avatar } from "./ui";
import PasswordDialog from "./PasswordDialog";
import AccountMenuItems from "./AccountMenu";
import { ROLE_LABEL, useMe } from "@/lib/me";

const KEY = "afs-gsb";
export const NAV_ITEMS = [
  { href: "/home", label: "Trang chủ", icon: Home },
  { href: "/projects", label: "Dự án", icon: FolderKanban },
  { href: "/agent", label: "Agent", icon: Bot },
  { href: "/library", label: "Thư viện", icon: Images },
  { href: "/usage", label: "Chi tiêu", icon: Wallet },
];

/** Sidebar của các trang toàn cục (Trang chủ, Dự án): gọn như Toonflow, có nút thu gọn và menu "Thêm" ở chân. */
export default function GlobalSidebar() {
  const path = usePathname();
  const me = useMe();
  const [collapsed, setCollapsed] = useState(false);
  const [more, setMore] = useState(false);
  const [pw, setPw] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setCollapsed(localStorage.getItem(KEY) === "1"); } catch {}
  }, []);
  useEffect(() => {
    if (!more) return;
    const down = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setMore(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMore(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [more]);

  const toggle = () => setCollapsed((c) => { try { localStorage.setItem(KEY, c ? "0" : "1"); } catch {} return !c; });
  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] transition";
  return (
    <aside className={`sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-line bg-surface/60 backdrop-blur-xl transition-[width] duration-200 lg:flex ${collapsed ? "w-[68px]" : "w-[250px]"}`}>
      <div className={`flex items-center px-4 pb-3 pt-5 ${collapsed ? "justify-center" : "justify-between"}`}>
        {!collapsed && (
          <div className="flex min-w-0 items-center gap-2.5">
            <Image src="/icon.svg" alt="Affica" width={30} height={30} unoptimized priority />
            <span className="truncate text-[20px] font-semibold tracking-tight">Affica Film</span>
          </div>
        )}
        <button onClick={toggle} aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"} title={collapsed ? "Mở rộng" : "Thu gọn"} className="rounded-md p-1.5 text-muted transition hover:bg-surface-3 hover:text-fg">
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {NAV_ITEMS.map((i) => {
          const active = path === i.href || (i.href === "/projects" && path.startsWith("/projects"));
          return (
            <Link key={i.href} href={i.href} title={collapsed ? i.label : undefined} className={`${item} ${collapsed ? "justify-center" : ""} ${active ? "bg-[linear-gradient(90deg,color-mix(in_srgb,var(--accent)_22%,transparent),color-mix(in_srgb,var(--accent)_4%,transparent))] font-medium text-fg shadow-[inset_2px_0_0_var(--accent)]" : "text-muted hover:bg-surface-2/80 hover:text-fg"}`}>
              <i.icon size={19} className={`shrink-0 ${active ? "text-accent" : ""}`} />
              {!collapsed && <span className="truncate">{i.label}</span>}
            </Link>
          );
        })}
      </nav>

      <div ref={box} className="relative border-t border-line p-3">
        {more && (
          <div role="menu" className="absolute bottom-full left-3 right-3 mb-2 overflow-hidden rounded-xl border border-line-strong bg-surface-2 p-1.5 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.7)]" style={collapsed ? { width: 220, right: "auto" } : undefined}>
            <AccountMenuItems onClose={() => setMore(false)} onPassword={() => setPw(true)} />
          </div>
        )}
        <button
          onClick={() => setMore((m) => !m)}
          aria-expanded={more}
          aria-haspopup="menu"
          title={collapsed ? (me ? (me.name ?? me.email) : "Tài khoản và cài đặt") : undefined}
          className={`flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 transition ${collapsed ? "justify-center" : ""} ${more ? "border-line-strong bg-surface-3" : "border-line bg-surface-2/60 hover:border-line-strong hover:bg-surface-2"}`}
        >
          {me ? <Avatar name={me.name ?? me.email} size={30} /> : <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full bg-surface-3 text-muted"><UserRound size={17} /></span>}
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 text-left leading-tight">
                <span className="block truncate text-[13.5px] font-medium text-fg">{me ? (me.name ?? me.email) : "Tài khoản"}</span>
                <span className="block truncate text-[11.5px] text-subtle">{me ? ROLE_LABEL[me.role] : "Cài đặt và đăng xuất"}</span>
              </span>
              <ChevronsUpDown size={15} className="shrink-0 text-subtle" />
            </>
          )}
        </button>
      </div>
      {pw && me && <PasswordDialog hasPassword={!!me.hasPassword} onClose={() => setPw(false)} />}
    </aside>
  );
}
