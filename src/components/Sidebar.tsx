"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Avatar } from "./ui";
import Logo from "./Logo";
import LogoutButton from "./LogoutButton";
import SidebarToggle from "./SidebarToggle";
import Hint from "./Hint";
import ProjectSwitcher from "./ProjectSwitcher";
import { LayoutGrid } from "lucide-react";
import { NAV, ROOT_NAV, navFor } from "@/lib/nav";
import { ROLE_LABEL, useMe } from "@/lib/me";

export default function Sidebar() {
  const path = usePathname();
  const current = navFor(path);
  const me = useMe();
  return (
    // aside KHÔNG được overflow-hidden: nút thu gọn nằm đè ra ngoài mép phải
    <aside data-theme="dark" className="sb text-fg sticky top-0 z-40 hidden h-screen shrink-0 border-r border-white/5 bg-[linear-gradient(180deg,#1f1813_0%,#16110d_55%,#110d0a_100%)] shadow-[8px_0_40px_-24px_rgb(60_30_5/0.6)] lg:block">
      <div className="flex h-full flex-col overflow-hidden whitespace-nowrap">
        <div aria-hidden className="sb-glow-top pointer-events-none absolute inset-x-0 top-0 -z-10 h-56" />
        <div aria-hidden className="sb-glow-bottom pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-72" />
        {/* Brand */}
        <div className="sb-hide px-5 pt-5 pb-4">
          <Logo size="sm" />
          <div className="mt-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-fg/45">AI Film Studio</div>
        </div>
        <div className="sb-only-collapsed justify-center pb-4 pt-5">
          <Image src="/icon.svg" alt="Affica" width={30} height={30} unoptimized priority />
        </div>

        {/* Cấp trên cùng: tất cả dự án */}
        <div className="sb-pad relative px-3 pb-1.5">
          <Link
            href={ROOT_NAV.href}
            title={`${ROOT_NAV.label}: ${ROOT_NAV.hint}`}
            className={`sb-center group flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-semibold transition ${current?.href === ROOT_NAV.href ? "bg-[linear-gradient(90deg,rgb(255_138_31/0.26),rgb(255_138_31/0.06))] text-fg ring-1 ring-inset ring-accent/30" : "text-muted hover:bg-white/5 hover:text-fg"}`}
          >
            <LayoutGrid size={17} className={`shrink-0 ${current?.href === ROOT_NAV.href ? "text-accent" : "text-subtle group-hover:text-muted"}`} />
            <span className="sb-hide">{ROOT_NAV.label}</span>
          </Link>
          <Hint k={ROOT_NAV.help} className="sb-hide absolute right-6 top-[42%] -translate-y-1/2" />
        </div>

        {/* Dự án đang làm */}
        <div className="sb-pad px-3 pb-3">
          <ProjectSwitcher />
        </div>

        <nav className="sb-pad flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 py-2">
          {NAV.filter((i) => !i.hidden).map((i, idx) => {
            const active = current?.href === i.href;
            const Icon = i.icon;
            return (
              <div key={i.href} className="relative">
              <Link
                href={i.href}
                title={`${i.label}: ${i.hint}`}
                style={{ "--i": idx + 1 } as React.CSSProperties}
                className={`sb-center reveal group relative flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200 ${active ? "bg-[linear-gradient(90deg,rgb(255_138_31/0.26),rgb(255_138_31/0.05))] text-fg shadow-[0_10px_26px_-14px_var(--accent)] ring-1 ring-inset ring-accent/30" : "text-muted hover:bg-white/5 hover:text-fg"}`}
              >
                {active && <span className="grow-y absolute -left-3 top-2.5 bottom-2.5 w-[3px] origin-center rounded-r-full bg-accent" />}
                <Icon size={19} className={`shrink-0 transition-transform duration-300 group-hover:scale-110 ${active ? "text-accent" : "text-subtle group-hover:text-muted"}`} strokeWidth={active ? 2.2 : 1.9} />
                <span className="sb-hide min-w-0 flex-1 pr-8">
                  <span className="block truncate text-[14px] font-semibold leading-tight">{i.label}</span>
                  <span className="mt-0.5 block truncate text-[11.5px] font-normal leading-tight text-fg/45">{i.hint}</span>
                </span>
                {i.badge && (
                  <>
                    <span className="sb-hide rounded-full bg-warn/15 px-1.5 text-[10.5px] font-semibold tabular-nums text-warn">{i.badge}</span>
                    <span className="sb-only-collapsed absolute right-2 top-1.5 h-2 w-2 rounded-full bg-accent ring-2 ring-surface" />
                  </>
                )}
              </Link>
              <Hint k={i.help} className="sb-hide absolute right-11 top-1/2 -translate-y-1/2" />
              </div>
            );
          })}
        </nav>

        <div className="sb-user m-3 flex items-center gap-2.5 rounded-xl border border-line bg-surface-2 p-2.5">
          <Avatar name={me?.name ?? me?.email ?? "Khách"} size={32} />
          <div className="sb-hide min-w-0 flex-1 leading-tight">
            <div className="truncate text-[13px] font-medium" title={me?.email}>{me?.name ?? me?.email ?? "Tài khoản thử"}</div>
            <div className="text-[11px] text-subtle">{me ? ROLE_LABEL[me.role] : "Chế độ thử"}</div>
          </div>
          <LogoutButton />
        </div>
      </div>

      <SidebarToggle />
    </aside>
  );
}
