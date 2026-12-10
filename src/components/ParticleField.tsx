"use client";

import { useEffect, useRef } from "react";

/** Quả cầu hạt 3D xoay chậm kèm vành hạt quay quanh, màu xanh/cyan. Vẽ canvas, giới hạn DPR, dừng khi tab ẩn và tắt khi người dùng chọn giảm chuyển động. */
export default function ParticleField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // hạt trên mặt cầu (Fibonacci) + hạt vành
    const N = 900, M = 260;
    const sph = Array.from({ length: N }, (_, i) => {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = i * 2.399963;
      return { x: Math.cos(t) * r, y, z: Math.sin(t) * r, ph: Math.random() * 6.28, s: 0.6 + Math.random() * 1.1 };
    });
    const ring = Array.from({ length: M }, () => ({ a: Math.random() * 6.28, r: 1.25 + Math.random() * 0.45, y: (Math.random() - 0.5) * 0.18, v: 0.15 + Math.random() * 0.3, s: 0.5 + Math.random() }));

    let w = 0, h = 0, dpr = 1, raf = 0, mx = 0, my = 0, tx = 0, ty = 0;
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const onMove = (e: PointerEvent) => { tx = e.clientX / w - 0.5; ty = e.clientY / h - 0.5; };

    const draw = (ms: number) => {
      const t = ms / 1000;
      mx += (tx - mx) * 0.04; my += (ty - my) * 0.04;
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * 0.34, cx = w * 0.7 - mx * 40, cy = h * 0.42 - my * 30;
      const ay = t * 0.18 + mx * 0.8, ax = 0.35 + my * 0.5;
      const cyA = Math.cos(ay), syA = Math.sin(ay), cxA = Math.cos(ax), sxA = Math.sin(ax);
      ctx.globalCompositeOperation = "lighter";

      const plot = (x: number, y: number, z: number, size: number, hue: number, a0: number) => {
        // xoay Y rồi X
        const x1 = x * cyA + z * syA, z1 = -x * syA + z * cyA;
        const y2 = y * cxA - z1 * sxA, z2 = y * sxA + z1 * cxA;
        const p = 1 / (1 - z2 * 0.35);
        const a = a0 * (0.25 + 0.75 * (z2 + 1.5) / 2.5);
        ctx.fillStyle = `hsla(${hue},95%,${62 + z2 * 14}%,${Math.max(0, a)})`;
        ctx.beginPath();
        ctx.arc(cx + x1 * R * p, cy + y2 * R * p, size * p, 0, 6.2832);
        ctx.fill();
      };

      for (const q of sph) {
        const k = 1 + 0.045 * Math.sin(t * 1.4 * q.s + q.ph) + 0.03 * Math.sin(q.y * 6 + t); // thở và gợn sóng
        plot(q.x * k, q.y * k, q.z * k, 1.1 + q.s * 0.5, 200 + q.y * 14, 0.85);
      }
      for (const q of ring) {
        q.a += q.v * 0.01;
        plot(Math.cos(q.a) * q.r, q.y + Math.sin(q.a * 3 + t) * 0.03, Math.sin(q.a) * q.r, q.s, 190, 0.55);
      }
      if (!still && !document.hidden) raf = requestAnimationFrame(draw);
    };

    size();
    window.addEventListener("resize", size);
    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(draw);
    const vis = () => { if (!document.hidden && !still) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); } };
    document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", size); window.removeEventListener("pointermove", onMove); document.removeEventListener("visibilitychange", vis); };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 -z-10 hidden h-full w-full dark:block [[data-theme=dark]_&]:block" />;
}
