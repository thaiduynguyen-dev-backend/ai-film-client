"use client";

import { useEffect, useState } from "react";

export type Bucket = { video: number; image: number; agent: number; byteplus: number; total: number };
export type UsageDay = { date: string; video: number; image: number; agent: number; total: number; count: number };
export type Usage = {
  today: Bucket;
  month: Bucket;
  all: Bucket;
  series: UsageDay[];
  models: { kind: "video" | "image" | "agent"; model: string; usd: number; count: number; inTok: number; outTok: number }[];
  users: (Bucket & { id: string; name: string; count: number })[];
};

export const usd = (n: number) => (n === 0 ? "$0" : n < 0.01 ? "<$0,01" : `$${n < 100 ? n.toFixed(2) : Math.round(n).toLocaleString("en-US")}`.replace(".", ","));

/** Chi tiêu BytePlus (video + ảnh) và agent, lấy từ server. Tải lại mỗi `every` ms (mặc định 60 giây). Lỗi hoặc chưa có thì trả null. */
export function useUsage(days = 30, every = 60_000): Usage | null {
  const [u, setU] = useState<Usage | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`/api/usage?days=${days}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (alive && d?.series) setU(d); })
        .catch(() => {});
    load();
    const t = setInterval(load, every);
    return () => { alive = false; clearInterval(t); };
  }, [days, every]);
  return u;
}
