"use client";

import { useEffect, useState } from "react";

/**
 * Chạy số đầu tiên trong chuỗi từ 0 lên giá trị thật ("5/9" → số 5 đếm lên, "9" giữ nguyên;
 * "$18,40" và "88%" giữ nguyên định dạng). SSR render sẵn giá trị cuối nên không nhảy layout.
 */
export default function CountUp({ value, duration = 1000 }: { value: string; duration?: number }) {
  const [t, setT] = useState(1);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setT(1 - Math.pow(1 - p, 4)); // easeOutQuart
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duration]);

  // Chỉ nội suy số đầu tiên; phần còn lại của chuỗi giữ nguyên
  const match = /\d+(?:[.,]\d+)?/.exec(value);
  let out = value;
  if (match) {
    const raw = match[0];
    const dec = (raw.split(/[.,]/)[1] ?? "").length;
    const s = (parseFloat(raw.replace(",", ".")) * t).toFixed(dec);
    out = value.slice(0, match.index) + (raw.includes(",") ? s.replace(".", ",") : s) + value.slice(match.index + raw.length);
  }

  return <span className="tabular-nums">{out}</span>;
}
