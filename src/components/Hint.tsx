"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleAlert } from "lucide-react";
import { HELP, type HelpKey } from "@/lib/help";

const W = 300;

/**
 * Dấu "!" giải thích một phần của giao diện.
 * Rê chuột hoặc focus bằng bàn phím thì hiện, bấm vào để ghim lại, bấm ra ngoài hoặc nhấn Esc để đóng.
 * Hộp giải thích vẽ qua portal để không bị menu hay thẻ có overflow-hidden cắt mất.
 */
export default function Hint({ k, className = "", size = 14 }: { k: HelpKey; className?: string; size?: number }) {
  const h = HELP[k];
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0, above: false });

  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const left = Math.min(Math.max(12, r.left + r.width / 2 - W / 2), window.innerWidth - W - 12);
    const above = r.bottom + 230 > window.innerHeight && r.top > 230;
    setPos({ left, top: above ? r.top - 8 : r.bottom + 8, above });
  };
  const show = () => { window.clearTimeout(timer.current); place(); setOpen(true); };
  const hideSoon = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { if (!pinned) setOpen(false); }, 140);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); setPinned(false); } };
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btn.current?.contains(t) || document.getElementById(id)?.contains(t)) return;
      setOpen(false);
      setPinned(false);
    };
    const onMove = () => place();
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, id]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-label={`Giải thích: ${h.title}`}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onMouseEnter={show}
        onMouseLeave={hideSoon}
        onFocus={show}
        onBlur={hideSoon}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pinned) { setPinned(false); setOpen(false); } else { setPinned(true); show(); }
        }}
        className={`inline-flex shrink-0 items-center justify-center rounded-full text-subtle/70 transition hover:text-accent focus-visible:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent/50 ${pinned ? "!text-accent" : ""} ${className}`}
      >
        <CircleAlert size={size} />
      </button>

      {open && typeof document !== "undefined" && createPortal(
        <div
          id={id}
          role="tooltip"
          onMouseEnter={() => window.clearTimeout(timer.current)}
          onMouseLeave={hideSoon}
          style={{ left: pos.left, top: pos.top, width: W, transform: pos.above ? "translateY(-100%)" : undefined }}
          className="palette-in fixed z-[90] rounded-xl border border-line-strong bg-surface p-3.5 text-left shadow-[0_24px_60px_-20px_rgb(10_12_24/0.55)]"
        >
          <div className="flex items-center gap-2 text-[13px] font-semibold text-fg">
            <CircleAlert size={14} className="text-accent" /> {h.title}
          </div>
          <div className="mt-2 space-y-1.5 text-[12.5px] font-normal normal-case leading-relaxed tracking-normal text-muted">
            {h.body.map((p) => <p key={p}>{p}</p>)}
          </div>
          {"example" in h && h.example && (
            <div className="mt-2.5 rounded-lg bg-surface-2 px-2.5 py-2 text-[12px] font-normal normal-case leading-relaxed tracking-normal text-muted">
              <span className="font-medium text-fg">Ví dụ: </span>{h.example}
            </div>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}
