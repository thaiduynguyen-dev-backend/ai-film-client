"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Badge } from "./ui";
import Hint from "./Hint";
import { TABS, parseView, type Group, type Tab } from "@/lib/nav";
import { useEpisode } from "@/lib/episode";
import type { Clip } from "@/lib/domain";
import { useClipParam } from "@/lib/useClip";

const statusTone: Record<Clip["status"], "ok" | "err" | "idle" | "info"> = { "Thành công": "ok", "Bị chặn": "err", "Nháp": "idle", "Sẵn sàng": "info", "Đang chạy": "info", "Lỗi": "err" };
const dot: Record<"ok" | "err" | "idle" | "info", string> = { ok: "bg-ok", err: "bg-err", idle: "bg-subtle", info: "bg-accent" };

/** Chọn clip đang làm: nút trước/sau và danh sách thả xuống kèm trạng thái. */
function ClipPicker() {
  const { clips } = useEpisode();
  const [clip, setClip] = useClipParam();
  const [open, setOpen] = useState(false);
  const idx = clips.findIndex((c) => c.id === clip);
  const cur = clips[idx];
  if (!cur) return null; // tập chưa có clip nào
  const go = (d: number) => setClip(clips[Math.min(clips.length - 1, Math.max(0, idx + d))].id);

  return (
    <div className="relative flex items-center gap-1">
      <button onClick={() => go(-1)} disabled={idx === 0} className="rounded-lg p-1.5 text-subtle transition hover:bg-surface-3 hover:text-fg disabled:opacity-30" aria-label="Clip trước"><ChevronLeft size={16} /></button>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-2.5 rounded-lg border border-line-strong bg-surface px-3 transition hover:border-accent"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="text-[11px] font-medium uppercase tracking-wider text-subtle">Clip</span>
        <span className="font-mono text-[14px] font-semibold">{cur.id}</span>
        <Badge tone={statusTone[cur.status]}>{cur.status}</Badge>
        <ChevronDown size={14} className={`text-subtle transition ${open ? "rotate-180" : ""}`} />
      </button>
      <button onClick={() => go(1)} disabled={idx === clips.length - 1} className="rounded-lg p-1.5 text-subtle transition hover:bg-surface-3 hover:text-fg disabled:opacity-30" aria-label="Clip sau"><ChevronRight size={16} /></button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <ul role="listbox" className="palette-in absolute right-0 top-11 z-40 w-[300px] overflow-hidden rounded-xl border border-line-strong bg-surface p-1.5 shadow-[0_24px_60px_-20px_rgb(10_12_24/0.5)]">
            {clips.map((c) => (
              <li key={c.id}>
                <button
                  role="option"
                  aria-selected={c.id === clip}
                  onClick={() => { setClip(c.id); setOpen(false); }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition ${c.id === clip ? "bg-accent/12" : "hover:bg-surface-2"}`}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dot[statusTone[c.status]]}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-[13px] font-semibold">{c.id}</span>
                    <span className="block text-[11.5px] text-subtle">{c.scene} · {c.dur}s · {c.shots} shot</span>
                  </span>
                  <span className="text-[11.5px] text-muted">{c.status}</span>
                  {c.id === clip && <Check size={14} className="text-accent" />}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default function SectionTabs({ group }: { group: Group }) {
  const path = usePathname();
  const sp = useSearchParams();
  const view = parseView(sp.get("view"));
  const clipParam = sp.get("clip");
  const tabs = TABS[group] as Tab[];

  // Giữ nguyên clip đang chọn khi đổi tab
  const hrefOf = (t: Tab) => {
    const q = new URLSearchParams();
    if (group === "clip" && clipParam) q.set("clip", clipParam);
    if (t.view) q.set("view", t.view);
    const s = q.toString();
    return s ? `${t.href}?${s}` : t.href;
  };
  const isActive = (t: Tab) => t.href === path && (t.view ? t.view === view : true);

  return (
    <div className="sticky top-14 z-20 flex h-12 items-center justify-between gap-4 border-b border-line bg-bg/80 px-8 backdrop-blur-xl">
      <nav className="flex items-center gap-0.5 rounded-xl bg-surface-3/70 p-1 ring-1 ring-inset ring-line" aria-label="Các mục trong phần này">
        {tabs.map((t) => {
          const on = isActive(t);
          return (
            <div
              key={t.label}
              className={`flex items-center rounded-lg transition-all duration-200 ${on ? "bg-surface shadow-[0_1px_2px_rgb(52_34_14/0.14),0_8px_16px_-10px_rgb(84_44_8/0.45)] ring-1 ring-line" : "hover:bg-surface/60"}`}
            >
              <Link
                href={hrefOf(t)}
                className={`flex h-8 items-center pl-3 pr-1.5 text-[13.5px] font-medium transition-colors ${on ? "text-fg" : "text-muted hover:text-fg"}`}
              >
                {on && <span className="pop mr-2 h-1.5 w-1.5 rounded-full bg-[linear-gradient(135deg,var(--accent-2),var(--accent))]" />}
                {t.label}
              </Link>
              <Hint k={t.help} size={13} className="mr-2 self-center" />
            </div>
          );
        })}
      </nav>
      {group === "clip" && <ClipPicker />}
    </div>
  );
}
