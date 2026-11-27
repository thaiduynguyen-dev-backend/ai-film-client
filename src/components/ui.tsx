import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import CountUp from "./CountUp";
import Hint from "./Hint";
import { POSTER_HUES } from "@/lib/palette";
import type { HelpKey } from "@/lib/help";

/* ---------- Badge ---------- */
export type Tone = "ok" | "warn" | "err" | "info" | "idle";

const toneCls: Record<Tone, string> = {
  ok: "text-ok bg-ok/10 ring-ok/25",
  warn: "text-warn bg-warn/10 ring-warn/25",
  err: "text-err bg-err/10 ring-err/25",
  info: "text-accent bg-accent/10 ring-accent/30",
  idle: "text-muted bg-surface-3 ring-line-strong",
};
const dotCls: Record<Tone, string> = {
  ok: "bg-ok", warn: "bg-warn", err: "bg-err", info: "bg-accent", idle: "bg-subtle",
};

export function Badge({ tone = "idle", dot = true, children }: { tone?: Tone; dot?: boolean; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset whitespace-nowrap ${toneCls[tone]}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotCls[tone]}`} />}
      {children}
    </span>
  );
}

/* ---------- Button ---------- */
type BtnProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
  icon?: LucideIcon;
  children?: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function Btn({ variant = "secondary", size = "md", icon: Icon, children, className = "", ...rest }: BtnProps) {
  const v = {
    primary:
      "btn-shine text-accent-ink bg-[linear-gradient(135deg,var(--accent-2),var(--accent))] shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_10px_22px_-10px_var(--accent)] hover:brightness-110 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_14px_28px_-10px_var(--accent)] border-transparent",
    secondary: "bg-surface text-fg border-line-strong shadow-[0_1px_2px_rgb(52_34_14/0.06)] hover:bg-surface-2 hover:border-accent/40",
    ghost: "bg-transparent text-muted border-transparent hover:bg-surface-3 hover:text-fg",
    danger: "bg-err/10 text-err border-err/30 hover:bg-err/20",
  }[variant];
  const s = size === "sm" ? "h-8 px-2.5 text-[13px] gap-1.5" : "h-9 px-3.5 text-sm gap-2";
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center whitespace-nowrap rounded-lg border font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${v} ${s} ${className}`}
    >
      {Icon && <Icon size={size === "sm" ? 14 : 16} strokeWidth={2} />}
      {children}
    </button>
  );
}

/* ---------- Layout ---------- */
/**
 * Tiêu đề trang: ô biểu tượng gradient, nhãn mục dạng viên thuốc, tiêu đề lớn, mô tả thoáng,
 * quầng sáng cam phía sau và đường kẻ mờ dần bên dưới.
 * variant="hero" dành cho trang cấp cao (to hơn, có nền chấm và quầng sáng hai bên).
 */
export function PageHeader({
  eyebrow, title, desc, actions, tag, icon: Icon, variant = "default", help,
}: { eyebrow?: string; title: string; desc?: string; actions?: ReactNode; tag?: ReactNode; icon?: LucideIcon; variant?: "default" | "hero"; help?: HelpKey }) {
  const hero = variant === "hero";
  return (
    <header className={`relative flex flex-wrap items-end justify-between gap-5 ${hero ? "mb-9 pb-9 pt-2" : "mb-7 pb-7"}`}>
      {/* Trang trí: nằm trong vùng đệm của trang nên không gây cuộn ngang */}
      <div aria-hidden className="pointer-events-none absolute -inset-x-8 -top-8 bottom-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_45%,transparent)]">
        <div className={`absolute rounded-full bg-accent/10 blur-3xl ${hero ? "-left-16 -top-10 h-64 w-[520px] bg-accent/15" : "-left-10 -top-12 h-44 w-[420px]"}`} />
        {hero && (
          <>
            <div className="absolute -right-20 -top-16 h-56 w-[380px] rounded-full bg-accent-2/15 blur-3xl" />
            <div
              className="absolute inset-y-0 right-0 w-[55%] opacity-60 [mask-image:linear-gradient(to_left,black,transparent_85%)]"
              style={{ backgroundImage: "radial-gradient(var(--line-strong) 1.2px, transparent 1.2px)", backgroundSize: "20px 20px" }}
            />
          </>
        )}
      </div>

      <div className="relative flex min-w-0 items-start gap-4">
        {Icon && (
          <span
            className={`mt-1 flex shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--accent-2),var(--accent))] text-accent-ink shadow-[0_12px_28px_-10px_var(--accent)] ring-1 ring-white/20 ${hero ? "h-14 w-14" : "h-12 w-12"}`}
          >
            <Icon size={hero ? 26 : 22} strokeWidth={2.1} />
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent ring-1 ring-inset ring-accent/20">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" />
              {eyebrow}
            </span>
          )}
          <div className={`flex flex-wrap items-center gap-3 ${eyebrow ? "mt-2.5" : ""}`}>
            <h1 className={`font-semibold tracking-[-0.025em] [text-wrap:balance] ${hero ? "text-[40px] leading-[1.05]" : "text-[31px] leading-[1.1]"}`}>{title}</h1>
            {help && <Hint k={help} size={hero ? 22 : 20} />}
            {tag}
          </div>
          {desc && <p className={`max-w-[660px] leading-relaxed text-muted ${hero ? "mt-3 text-[15.5px]" : "mt-2 text-[14.5px]"}`}>{desc}</p>}
        </div>
      </div>

      {actions && <div className="relative flex items-center gap-2">{actions}</div>}
      <div aria-hidden className="sprockets absolute inset-x-0 bottom-0" />
    </header>
  );
}

export function Page({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <div className={`stagger mx-auto w-full px-8 py-8 ${wide ? "max-w-[1560px]" : "max-w-[1320px]"}`}>{children}</div>;
}

export function Card({
  title, desc, right, children, className = "", pad = false, help,
}: { title?: string; desc?: string; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean; help?: HelpKey }) {
  return (
    <section className={`surface overflow-hidden rounded-xl ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-[14px] font-semibold">{title}</h2>
              {help && <Hint k={help} />}
            </div>
            {desc && <p className="mt-0.5 text-xs text-muted">{desc}</p>}
          </div>
          {right}
        </div>
      )}
      <div className={pad ? "p-5" : ""}>{children}</div>
    </section>
  );
}

/* ---------- Table ---------- */
export function Th({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <th className={`whitespace-nowrap border-y border-line bg-surface-2/60 px-5 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-subtle ${className}`}>
      {children}
    </th>
  );
}
export function Td({ children, className = "" }: { children?: ReactNode; className?: string }) {
  return <td className={`px-5 py-3 align-middle ${className}`}>{children}</td>;
}

/* ---------- Progress ---------- */
export function Bar({ value, tone = "info", h = 6 }: { value: number; tone?: Tone; h?: number }) {
  const c = tone === "info" ? "bg-[linear-gradient(90deg,var(--accent),var(--accent-2))]" : dotCls[tone];
  return (
    <div className="overflow-hidden rounded-full bg-surface-3" style={{ height: h }}>
      <div className={`grow-x h-full rounded-full transition-[width] duration-700 ${c}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 96, stroke = 8, label, sub }: { value: number; size?: number; stroke?: number; label?: string; sub?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="ringg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--accent)" />
            <stop offset="1" stopColor="var(--accent-2)" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <circle
          className="ring-draw" style={{ "--c": c } as React.CSSProperties}
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="url(#ringg)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-xl font-semibold tabular-nums leading-none">{label ?? `${value}%`}</div>
        {sub && <div className="mt-1 text-[10px] uppercase tracking-wider text-subtle">{sub}</div>}
      </div>
    </div>
  );
}

/* ---------- Poster: ảnh giữ chỗ có chiều sâu, ổn định theo tên ---------- */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return h >>> 0;
}

// Bảng màu điện ảnh hài hòa: cam, hổ phách, gỉ sắt và mòng két trầm làm màu bù
const HUES = POSTER_HUES;

export function Poster({
  name, ratio = "9:16", caption, className = "", kind,
}: { name: string; ratio?: "9:16" | "1:1" | "16:9"; caption?: string; className?: string; kind?: "person" | "place" | "prop" | "frame" }) {
  const h = hash(name);
  const a = HUES[h % HUES.length];
  const b = HUES[(h >>> 5) % HUES.length] === a ? (a + 70) % 360 : HUES[(h >>> 5) % HUES.length];
  const aspect = ratio === "9:16" ? "9 / 16" : ratio === "16:9" ? "16 / 9" : "1 / 1";
  const bg = `radial-gradient(120% 80% at 30% 15%, hsl(${a} 62% 58% / .9), transparent 62%), radial-gradient(100% 90% at 80% 100%, hsl(${b} 52% 36% / .95), transparent 66%), linear-gradient(160deg, hsl(${a} 40% 26%), hsl(${b} 42% 16%))`;
  return (
    <div className={`grain relative overflow-hidden rounded-lg ring-1 ring-inset ring-white/10 ${className}`} style={{ aspectRatio: aspect, background: bg }}>
      {kind === "person" && (
        <svg viewBox="0 0 100 160" className="absolute inset-x-0 bottom-0 h-[78%] w-full opacity-35" preserveAspectRatio="xMidYMax meet">
          <circle cx="50" cy="48" r="17" fill="white" />
          <path d="M14 160c0-34 15-56 36-56s36 22 36 56z" fill="white" />
        </svg>
      )}
      {kind === "place" && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full opacity-30" preserveAspectRatio="none">
          <path d="M0 62 L30 48 L70 48 L100 62 V100 H0z" fill="white" fillOpacity=".25" />
          <path d="M30 48 V10 H70 V48" fill="none" stroke="white" strokeWidth=".8" />
          <path d="M0 62 L30 48 M100 62 L70 48" stroke="white" strokeWidth=".8" />
        </svg>
      )}
      {kind === "prop" && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full opacity-40">
          <circle cx="50" cy="54" r="20" fill="none" stroke="white" strokeWidth="3" />
          <circle cx="50" cy="28" r="6" fill="white" fillOpacity=".9" />
        </svg>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />
      {caption && (
        <div className="absolute bottom-1.5 left-2 right-2 truncate font-mono text-[10px] font-medium text-white/80">{caption}</div>
      )}
    </div>
  );
}

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const h = HUES[hash(name) % HUES.length];
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white ring-1 ring-white/15"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${h} 62% 50%), hsl(${h} 58% 34%))` }}
    >
      {name.slice(0, 1).toUpperCase()}
    </div>
  );
}

/* ---------- Segmented control ---------- */
export function Segmented<T extends string>({
  value, onChange, options, full = false,
}: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; full?: boolean }) {
  return (
    <div className={`rounded-lg bg-surface-2 p-0.5 ring-1 ring-inset ring-line ${full ? "flex w-full" : "inline-flex"}`}>
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-[13px] font-medium transition ${full ? "flex-1 !px-2" : ""} ${value === o.value ? "bg-surface-3 text-fg shadow-sm ring-1 ring-line-strong" : "text-muted hover:text-fg"}`}
        >
          {o.label}
          {o.count !== undefined && <span className="rounded bg-surface px-1.5 text-[10.5px] tabular-nums text-subtle">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Stat({
  icon: Icon, label, value, hint, tone = "idle", help,
}: { icon: LucideIcon; label: string; value: string; hint?: string; tone?: Tone; help?: HelpKey }) {
  // Một kiểu ô biểu tượng duy nhất (nền mực ấm, biểu tượng cam) cho hài hòa với menu trái.
  // Trạng thái chỉ hiện bằng chấm nhỏ cạnh nhãn.
  return (
    <div className="surface lift relative overflow-hidden rounded-xl p-4">
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-accent opacity-[0.1] blur-2xl" />
      <div className="relative flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[12.5px] font-medium text-muted">
          {tone !== "idle" && <span className={`h-1.5 w-1.5 rounded-full ${dotCls[tone]}`} />}
          {label}
          {help && <Hint k={help} size={13} />}
        </span>
        <span className="flex h-8 w-8 items-center justify-center rounded-[11px] bg-[linear-gradient(145deg,#2b2018,#16100c)] text-accent-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_8px_16px_-8px_rgb(40_20_4/0.5)] ring-1 ring-white/10"><Icon size={16} strokeWidth={2.1} /></span>
      </div>
      <div className="relative mt-3 text-[30px] font-semibold leading-none tabular-nums tracking-tight"><CountUp value={value} /></div>
      {hint && <div className="relative mt-2 text-xs text-subtle">{hint}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line-strong bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-muted">{children}</kbd>;
}

export function Divider() {
  return <div className="h-px bg-line" />;
}
