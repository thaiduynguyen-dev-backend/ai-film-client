"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookMarked, ChevronDown, ChevronRight, FileText, Film, Folder, FolderOpen, Home, LayoutDashboard, ListTodo, MoreHorizontal, Network, Plus, Search, Settings, Wallet, Check } from "lucide-react";
import AccountMenuItems from "./AccountMenu";
import PasswordDialog from "./PasswordDialog";
import NewProjectDialog from "./NewProjectDialog";
import WorkspaceGate from "./WorkspaceGate";
import ProjectLogo from "./ProjectLogo";
import { useMe } from "@/lib/me";
import { markOpened, useSortedProjects } from "@/lib/recent";
import { useProjectSpent } from "@/lib/runs";
import { useWorkspace } from "@/lib/workspace";
import { usd } from "@/lib/ark";

/** Popover đóng khi bấm ra ngoài hoặc nhấn Esc. */
function Popover({ trigger, children }: { trigger: (s: { open: boolean; toggle: () => void }) => ReactNode; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && children(() => setOpen(false))}
    </div>
  );
}

const pill = "flex h-10 items-center rounded-2xl border border-line bg-surface/90 shadow-[0_8px_24px_-14px_rgb(0_0_0/0.6)] backdrop-blur";
const iconBtn = "flex h-8 w-8 items-center justify-center rounded-xl text-muted transition hover:bg-surface-3 hover:text-fg";
const menu = "absolute z-50 mt-2 overflow-hidden rounded-xl border border-line-strong bg-surface-2 p-1.5 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.7)]";

/** Cây tài liệu của nhóm Chuẩn bị / Clip / Sổ chuẩn, giống khung Tài liệu của Toonflow. */
type TreeItem = { label: string; href: string; prefix?: string };
const TREE: { name: string; items: TreeItem[] }[] = [
  { name: "Chuẩn bị", items: [
    { label: "Kịch bản", href: "/prepare/script" },
    { label: "Tài sản và giọng", href: "/prepare/assets" },
    { label: "Tạo ảnh", href: "/prepare/images" },
    { label: "Thông tin cố định", href: "/prepare/info" },
  ] },
  { name: "Clip", items: [{ label: "Soạn clip và prompt", href: "/clip/edit", prefix: "/clip" }] },
  // TẠM ẨN nhóm Sổ chuẩn (trang /notes/* vẫn còn, chỉ không hiện ở cây tài liệu)
  // { name: "Sổ chuẩn", items: [
  //   { label: "Sổ chuẩn và tập sau", href: "/notes/ledger" },
  //   { label: "Nhật ký", href: "/notes/log" },
  // ] },
];

const DOC_PREFIX = ["/prepare", "/clip", "/notes"];
export const isDocPath = (p: string) => DOC_PREFIX.some((d) => p.startsWith(d));

function DocTree({ path }: { path: string }) {
  const { project, episode } = useWorkspace();
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  return (
    <aside className="hidden w-[240px] shrink-0 flex-col border-r border-line bg-surface md:flex">
      <div className="truncate px-4 pb-2 pt-4 text-[12px] font-semibold uppercase tracking-wider text-subtle">Tài liệu · Tập {episode}</div>
      <div className="px-3 pb-1 text-[13px] font-medium text-muted"><span className="truncate">{project.name}</span></div>
      <nav className="flex-1 overflow-y-auto px-2 pb-4">
        {TREE.map((g) => {
          const shut = closed[g.name];
          return (
            <div key={g.name} className="mt-1">
              <button onClick={() => setClosed((c) => ({ ...c, [g.name]: !c[g.name] }))} className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13.5px] font-medium text-fg hover:bg-surface-2" aria-expanded={!shut}>
                {shut ? <ChevronRight size={14} className="text-subtle" /> : <ChevronDown size={14} className="text-subtle" />}
                {shut ? <Folder size={15} className="text-accent" /> : <FolderOpen size={15} className="text-accent" />}
                {g.name}
              </button>
              {!shut && g.items.map((i) => {
                const on = path === i.href || (i.prefix ? path.startsWith(i.prefix) : false);
                return (
                  <Link key={i.href} href={i.href} className={`ml-5 flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13.5px] transition ${on ? "bg-surface-3 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg"}`}>
                    <FileText size={14} className="shrink-0 text-subtle" />
                    <span className="truncate">{i.label}</span>
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

/** Thanh trên của workspace: thoát, cài đặt, dự án/tập, tab Canvas | Tài liệu | Xuất phim, và menu thêm. */
export default function WorkspaceShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const me = useMe();
  const { projects, project, episode, select } = useWorkspace();
  const sorted = useSortedProjects(projects);
  const spent = useProjectSpent();
  const [pw, setPw] = useState(false);
  const [newProj, setNewProj] = useState(false);

  const tabs = [
    { href: "/canvas", label: "Canvas", icon: Network, on: path.startsWith("/canvas") },
    { href: "/prepare/script", label: "Tài liệu", icon: FileText, on: isDocPath(path) },
    { href: "/assemble", label: "Xuất phim", icon: Film, on: path.startsWith("/assemble") },
  ];
  const extra = [
    { href: "/", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/queue", label: "Hàng đợi API", icon: ListTodo },
    { href: "/guide", label: "Hướng dẫn", icon: BookMarked },
  ];
  const moreOn = extra.some((e) => (e.href === "/" ? path === "/" : path.startsWith(e.href)));

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="relative z-40 flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3 py-2 xl:h-[56px] xl:flex-nowrap xl:py-0">
        {/* Trái: thoát, cài đặt, dự án/tập */}
        <div className="flex min-w-0 items-center gap-2">
          <div className={`${pill} shrink-0 gap-0.5 px-1`}>
            <Link href="/home" aria-label="Về trang chủ" title="Về trang chủ" className={iconBtn}><Home size={17} /></Link>
            <Popover trigger={({ open, toggle }) => <button onClick={toggle} aria-label="Cài đặt" title="Cài đặt" aria-expanded={open} className={iconBtn}><Settings size={17} /></button>}>
              {(close) => (
                <div role="menu" className={`${menu} left-0 w-[240px]`}>
                  {me && <div className="px-3 pb-2 pt-1.5 text-[12px] text-subtle">{me.email}</div>}
                  <AccountMenuItems onClose={close} onPassword={() => setPw(true)} />
                </div>
              )}
            </Popover>
          </div>

          <Popover trigger={({ open, toggle }) => (
            <button onClick={toggle} aria-expanded={open} className={`${pill} min-w-0 max-w-[calc(100vw-9rem)] gap-2.5 pl-2 pr-3 xl:max-w-[420px] text-[14px] transition hover:border-line-strong`}>
              <ProjectLogo project={project} size={24} />
              <span className="max-w-[110px] truncate font-medium sm:max-w-[200px]">{project.name}</span>
              <span className="h-4 w-px bg-line-strong" />
              <span className="whitespace-nowrap text-muted">Tập {episode}</span>
              <ChevronDown size={14} className="text-subtle" />
            </button>
          )}>
            {(close) => (
              <div className={`${menu} left-0 w-[340px] max-w-[calc(100vw-1.5rem)]`}>
                <div className="px-2.5 pb-1 pt-1 text-[11.5px] font-semibold uppercase tracking-wider text-subtle">Dự án</div>
                <ul className="max-h-[220px] overflow-y-auto">
                  {sorted.map((p) => (
                    <li key={p.id}>
                      <button onClick={() => { markOpened(p.id); select(p.id); }} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] ${p.id === project.id ? "bg-surface-3" : "hover:bg-surface-3"}`}>
                        <ProjectLogo project={p} size={22} /><span className="min-w-0 flex-1 truncate">{p.name}</span>{p.id === project.id && <Check size={14} className="text-accent" />}
                      </button>
                    </li>
                  ))}
                </ul>
                <button onClick={() => { close(); setNewProj(true); }} className="mt-1 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium text-accent hover:bg-accent/10">
                  <span className="grid h-[22px] w-[22px] place-items-center rounded-md bg-accent/15"><Plus size={14} /></span>Thêm dự án mới
                </button>
                <div className="px-2.5 pb-1 pt-2.5 text-[11.5px] font-semibold uppercase tracking-wider text-subtle">Tập</div>
                <div className="flex max-h-[120px] flex-wrap gap-1.5 overflow-y-auto px-2 pb-2">
                  {project.episodes.map((ep) => (
                    <button key={ep} onClick={() => { select(project.id, ep); close(); }} className={`rounded-lg px-2.5 py-1 text-[13px] ${ep === episode ? "bg-accent text-accent-ink" : "bg-surface-3 text-muted hover:text-fg"}`}>{ep}</button>
                  ))}
                </div>
              </div>
            )}
          </Popover>
        </div>

        {/* Giữa: tab */}
        <nav className={`${pill} order-last mx-auto max-w-full gap-0.5 p-1 sm:gap-1 xl:absolute xl:left-1/2 xl:order-none xl:mx-0 xl:-translate-x-1/2`} aria-label="Khu vực làm việc">
          {tabs.map((t) => (
            <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined} className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-[13px] max-[360px]:[&>svg]:hidden sm:px-3.5 sm:text-[13.5px] font-medium transition ${t.on ? "bg-accent text-accent-ink shadow-[0_6px_16px_-8px_var(--accent)]" : t.href === "/canvas" ? "font-bold text-white hover:bg-surface-3" : "text-muted hover:text-fg"}`}>
              <t.icon size={15} />{t.label}
              {!t.on && t.href === "/canvas" && (
                <span aria-hidden className="relative -mt-3 ml-0.5 flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                </span>
              )}
            </Link>
          ))}
          <Popover trigger={({ open, toggle }) => <button onClick={toggle} aria-label="Thêm" aria-expanded={open} className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${moreOn ? "bg-surface-3 text-fg" : "text-muted hover:text-fg"}`}><MoreHorizontal size={17} /></button>}>
            {(close) => (
              <div role="menu" className={`${menu} right-0 w-[210px]`}>
                {extra.map((e) => (
                  <Link key={e.href} role="menuitem" href={e.href} onClick={close} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] hover:bg-surface-3"><e.icon size={15} />{e.label}</Link>
                ))}
              </div>
            )}
          </Popover>
        </nav>

        {/* Phải: chi phí, tìm */}
        <div className="flex items-center gap-2">
          <div className={`${pill} hidden gap-2 px-3 text-[12.5px] lg:flex`} title={`Tổng tiền ${spent.count} lần gửi thật đã chạy xong của dự án này, tính từ token BytePlus trả về (mô phỏng không tính). Không phải số dư tài khoản BytePlus.`}>
            <Wallet size={14} className="text-accent" /><span className="text-subtle">Đã tiêu</span><span className="font-medium tabular-nums">{usd(spent.total)}</span>
          </div>
          <button onClick={() => window.dispatchEvent(new Event("open-palette"))} aria-label="Tìm trang, thao tác (Ctrl K)" title="Tìm trang, thao tác (Ctrl K)" className={`${pill} w-10 justify-center text-muted hover:text-fg`}><Search size={16} /></button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 border-t border-line">
        {isDocPath(path) && <DocTree path={path} />}
        <main className="relative min-w-0 flex-1 overflow-y-auto"><Suspense fallback={null}><WorkspaceGate>{children}</WorkspaceGate></Suspense></main>
      </div>
      <NewProjectDialog open={newProj} onClose={() => setNewProj(false)} onCreated={(p) => { markOpened(p.id); select(p.id); }} />
      {pw && me && <PasswordDialog hasPassword={!!me.hasPassword} onClose={() => setPw(false)} />}
    </div>
  );
}
