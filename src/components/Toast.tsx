"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

type Tone = "success" | "error" | "warn" | "info";
type Toast = { id: number; title: string; desc?: string; tone: Tone; leaving: boolean };
type Push = (t: { title: string; desc?: string; tone?: Tone }) => void;

const Ctx = createContext<Push>(() => {});
export const useToast = () => useContext(Ctx);

const icon = { success: CheckCircle2, error: XCircle, warn: AlertTriangle, info: Info } as const;
const color = { success: "text-ok bg-ok/12", error: "text-err bg-err/12", warn: "text-warn bg-warn/12", info: "text-accent bg-accent/12" } as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((s) => s.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 300);
  }, []);

  const push = useCallback<Push>(
    ({ title, desc, tone = "success" }) => {
      const id = nextId.current++;
      setItems((s) => [...s.slice(-3), { id, title, desc, tone, leaving: false }]);
      setTimeout(() => dismiss(id), 4200);
    },
    [dismiss],
  );

  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-6 right-6 z-[70] flex w-[340px] flex-col gap-2.5" aria-live="polite">
        {items.map((t) => {
          const Icon = icon[t.tone];
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border border-line-strong bg-surface p-3.5 shadow-[0_18px_40px_-18px_rgb(20_24_45/0.45)] ${t.leaving ? "toast-out" : "toast-in"}`}
            >
              <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${color[t.tone]}`}><Icon size={16} /></span>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-semibold">{t.title}</div>
                {t.desc && <div className="mt-0.5 text-[12.5px] text-muted">{t.desc}</div>}
              </div>
              <button onClick={() => dismiss(t.id)} className="rounded-md p-1 text-subtle transition hover:bg-surface-3 hover:text-fg" aria-label="Đóng">
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}
