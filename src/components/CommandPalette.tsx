"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, LogOut, Moon, PanelLeftClose, Search } from "lucide-react";
import { GROUP_LABEL, NAV, TABS, type Group, type Tab } from "@/lib/nav";
import { Kbd } from "./ui";

type Item = { id: string; label: string; group: string; icon: React.ComponentType<{ size?: number; className?: string }>; run: () => void };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const show = () => { setQ(""); setActive(0); setOpen(true); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); show(); }
      else if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", key);
    window.addEventListener("open-palette", show);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("open-palette", show); };
  }, []);

  const items = useMemo<Item[]>(() => {
    const pages: Item[] = [
      ...NAV.filter((i) => !i.hidden).map((i) => ({ id: i.href, label: i.label, group: "Trang", icon: i.icon, run: () => router.push(i.href) })),
      ...(Object.keys(TABS) as Group[]).flatMap((g) =>
        (TABS[g] as Tab[]).map((t) => ({
          id: `${g}:${t.label}`,
          label: `${GROUP_LABEL[g]} › ${t.label}`,
          group: "Đi tới",
          icon: NAV.find((n) => n.label === GROUP_LABEL[g])!.icon,
          run: () => router.push(t.view ? `${t.href}?view=${t.view}` : t.href),
        })),
      ),
    ];
    const actions: Item[] = [
      { id: "sidebar", label: "Thu gọn / mở rộng thanh điều hướng (Ctrl+B)", group: "Thao tác", icon: PanelLeftClose, run: () => document.querySelector<HTMLButtonElement>("button[data-sb-toggle]")?.click() },
      { id: "theme", label: "Đổi giao diện sáng / tối", group: "Thao tác", icon: Moon, run: () => document.querySelector<HTMLButtonElement>('button[aria-label="Đổi giao diện sáng/tối"]')?.click() },
      {
        id: "logout", label: "Đăng xuất", group: "Thao tác", icon: LogOut,
        // Cố ý điều hướng cứng để xóa sạch cache client sau khi đăng xuất
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        run: async () => { try { await fetch("/api/auth/logout", { method: "POST" }); } catch {} window.location.assign("/login"); },
      },
    ];
    return [...pages, ...actions];
  }, [router]);

  const shown = useMemo(() => (q ? items.filter((i) => norm(i.label + " " + i.group).includes(norm(q))) : items), [items, q]);

  const go = (i?: Item) => { if (!i) return; setOpen(false); i.run(); };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(shown.length - 1, a + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); go(shown[active]); }
  };

  if (!open) return null;

  return (
    <div className="overlay-in fixed inset-0 z-[80] flex items-start justify-center bg-[rgb(10_12_24/0.45)] px-4 pt-[14vh] backdrop-blur-sm" onMouseDown={() => setOpen(false)}>
      <div className="palette-in w-full max-w-[560px] overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_40px_90px_-30px_rgb(10_12_24/0.6)]" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Bảng lệnh">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={17} className="text-subtle" />
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={onKey}
            placeholder="Tìm trang hoặc thao tác…"
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle"
          />
          <Kbd>Esc</Kbd>
        </div>
        <ul className="max-h-[360px] overflow-y-auto p-2">
          {shown.length === 0 && <li className="px-4 py-8 text-center text-[13.5px] text-muted">Không có kết quả cho “{q}”.</li>}
          {shown.map((i, idx) => {
            const Icon = i.icon;
            const showGroup = idx === 0 || shown[idx - 1].group !== i.group;
            return (
              <li key={i.id}>
                {showGroup && <div className="px-3 pb-1 pt-2.5 text-[10.5px] font-medium uppercase tracking-[0.14em] text-subtle">{i.group}</div>}
                <button
                  onMouseMove={() => setActive(idx)}
                  onClick={() => go(i)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[14px] transition-colors ${idx === active ? "bg-accent/12 text-fg" : "text-muted"}`}
                >
                  <Icon size={16} className={idx === active ? "text-accent" : "text-subtle"} />
                  <span className="flex-1">{i.label}</span>
                  {idx === active && <CornerDownLeft size={14} className="text-accent" />}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-4 border-t border-line bg-surface-2/60 px-4 py-2.5 text-[11.5px] text-subtle">
          <span className="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> chọn</span>
          <span className="flex items-center gap-1.5"><Kbd>Enter</Kbd> mở</span>
        </div>
      </div>
    </div>
  );
}
