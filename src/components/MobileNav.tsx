"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "./GlobalSidebar";

/** Thanh điều hướng cho màn hẹp (dưới lg), nơi sidebar bị ẩn. */
export default function MobileNav() {
  const path = usePathname();
  return (
    <header className="flex items-center gap-2 border-b border-line bg-surface/70 px-3 py-2 backdrop-blur-xl lg:hidden">
      <Link href="/home" className="flex shrink-0 items-center gap-2 pr-1" aria-label="Trang chủ">
        <Image src="/icon.svg" alt="" width={26} height={26} unoptimized />
        <span className="hidden text-[16px] font-semibold tracking-tight min-[420px]:block">Affica Film</span>
      </Link>
      <nav className="ml-auto flex items-center gap-1 overflow-x-auto [scrollbar-width:none]">
        {NAV_ITEMS.map((i) => {
          const active = path === i.href || path.startsWith(i.href + "/");
          return (
            <Link key={i.href} href={i.href} aria-label={i.label} className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] transition ${active ? "bg-accent/15 font-medium text-fg" : "text-muted hover:text-fg"}`}>
              <i.icon size={17} className={active ? "text-accent" : ""} />
              <span className={active ? "" : "hidden sm:inline"}>{i.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
