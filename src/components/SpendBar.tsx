"use client";

import Link from "next/link";
import { Bot, Film, Wallet } from "lucide-react";
import { useUsage, usd } from "@/lib/usage";

/** Thanh trên cùng của trang toàn cục: tiền đã tiêu ở BytePlus (video + ảnh) và agent. Bấm để mở trang Chi tiêu. */
export default function SpendBar() {
  const u = useUsage(30);
  if (!u) return null;
  const chip = "flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-2/60 px-3 py-1 text-[12.5px]";
  return (
    <Link href="/usage" title="Xem chi tiêu theo ngày" className="flex items-center gap-x-4 gap-y-1 overflow-x-auto border-b border-line bg-surface/55 px-4 py-2 backdrop-blur-xl transition hover:bg-surface/75 sm:px-8 [scrollbar-width:none]">
      <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] font-medium text-muted"><Wallet size={15} className="text-accent" />Chi tiêu</span>
      <span className={chip}><span className="text-muted">Hôm nay</span><b className="tabular-nums">{usd(u.today.total)}</b></span>
      <span className={chip}><span className="text-muted">Tháng này</span><b className="tabular-nums">{usd(u.month.total)}</b></span>
      <span className={chip}><span className="text-muted">Tổng</span><b className="tabular-nums">{usd(u.all.total)}</b></span>
      <span className="ml-auto hidden shrink-0 items-center gap-3 text-[12.5px] text-muted md:flex">
        <span className="flex items-center gap-1.5"><Film size={14} className="text-accent" />BytePlus <b className="tabular-nums text-fg">{usd(u.all.byteplus)}</b></span>
        <span className="flex items-center gap-1.5"><Bot size={14} className="text-[#f5a524]" />Agent <b className="tabular-nums text-fg">{usd(u.all.agent)}</b></span>
      </span>
    </Link>
  );
}
