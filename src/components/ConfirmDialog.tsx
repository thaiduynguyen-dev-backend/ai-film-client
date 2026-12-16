"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Coins, Send, X, XCircle } from "lucide-react";
import { Btn } from "./ui";

export type ConfirmOpts = {
  title: string;
  /** Đoạn mô tả ngắn dưới tiêu đề */
  desc?: ReactNode;
  /** Các dòng thông tin: nhãn bên trái, giá trị bên phải */
  rows?: { label: string; value: ReactNode }[];
  /** Số tiền ước tính, hiện nổi bật */
  amount?: string;
  /** Lưu ý nhỏ ở cuối */
  note?: ReactNode;
  /** danger: đỏ (tốn tiền thật, mất dữ liệu); warn: vàng; info: xanh */
  tone?: "danger" | "warn" | "info" | "error";
  /** Nguyên văn lỗi hoặc nội dung dài, hiện trong khung riêng, chọn và copy được */
  detail?: string;
  /** Chỉ một nút (hộp thông báo lỗi) */
  single?: boolean;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Ô chọn trong hộp (ví dụ chọn model). Đổi lựa chọn thì gọi onChange; giá và ghi chú tính lại theo lựa chọn */
  select?: {
    label: string;
    value: string;
    options: { value: string; label: string; amount?: string; note?: string }[];
    onChange: (v: string) => void;
  };
};

type Ask = (o: ConfirmOpts) => Promise<boolean>;
const Ctx = createContext<Ask>(() => Promise.resolve(false));
/** Hộp xác nhận giữa màn hình, thay cho window.confirm. Trả về true nếu bấm đồng ý. */
export const useConfirm = () => useContext(Ctx);
/** Hộp báo lỗi to giữa màn hình, chỉ có nút đóng. */
export const useAlert = () => {
  const ask = useConfirm();
  return useCallback((o: ConfirmOpts) => ask({ tone: "error", single: true, confirmLabel: "Đã hiểu", ...o }).then(() => undefined), [ask]);
};

const toneCls = {
  error: { chip: "bg-err/12 text-err", amount: "text-err", btn: "danger" as const },
  danger: { chip: "bg-err/12 text-err", amount: "text-err", btn: "danger" as const },
  warn: { chip: "bg-warn/12 text-warn", amount: "text-warn", btn: "primary" as const },
  info: { chip: "bg-accent/12 text-accent", amount: "text-accent", btn: "primary" as const },
};

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [cur, setCur] = useState<ConfirmOpts | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const [pick, setPick] = useState<string>("");

  const ask = useCallback<Ask>((o) => {
    resolver.current?.(false);
    setCur(o);
    setPick(o.select?.value ?? "");
    return new Promise<boolean>((res) => { resolver.current = res; });
  }, []);

  const close = useCallback((v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setCur(null);
  }, []);

  useEffect(() => {
    if (!cur) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(false);
      else if (e.key === "Enter") { e.preventDefault(); close(true); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [cur, close]);

  const t = toneCls[cur?.tone ?? "info"];
  const opt = cur?.select?.options.find((x) => x.value === pick);
  const amount = opt?.amount ?? cur?.amount;
  const Icon = cur?.tone === "error" ? XCircle : cur?.tone === "danger" ? Coins : cur?.tone === "warn" ? AlertTriangle : Send;

  return (
    <Ctx.Provider value={ask}>
      {children}
      {cur && createPortal(
        <div className="fixed inset-0 z-[90] grid place-items-center bg-black/45 p-4 backdrop-blur-[2px]">
          <div role="alertdialog" aria-modal="true" aria-label={cur.title} className="w-full max-w-[520px] overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_30px_80px_-20px_rgb(20_24_45/0.55)]">
            <div className="flex items-start gap-3.5 px-6 pb-4 pt-6">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.chip}`}><Icon size={21} /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[16px] font-semibold leading-snug">{cur.title}</h2>
                {cur.desc && <p className="mt-1 text-[13px] leading-snug text-muted">{cur.desc}</p>}
              </div>
              <button onClick={() => close(false)} aria-label="Đóng" className="rounded-md p-1 text-subtle transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
            </div>

            {cur.select && (
              <div className="mx-6 mb-3">
                <label className="mb-1 block text-[12px] text-muted">{cur.select.label}</label>
                <select
                  value={pick}
                  onChange={(e) => { setPick(e.target.value); cur.select?.onChange(e.target.value); }}
                  className="w-full rounded-xl border border-line-strong bg-surface-2 px-3 py-2 text-[13px] text-fg outline-none focus:border-accent"
                >
                  {cur.select.options.map((o) => <option key={o.value} value={o.value}>{o.label}{o.amount ? ` · ${o.amount}` : ""}</option>)}
                </select>
                {opt?.note && <p className="mt-1.5 text-[11.5px] leading-snug text-subtle">{opt.note}</p>}
              </div>
            )}

            {(cur.rows?.length || amount) && (
              <div className="mx-6 mb-4 overflow-hidden rounded-xl border border-line bg-surface-2/60">
                {cur.rows?.map((r) => (
                  <div key={r.label} className="flex items-center justify-between gap-4 border-b border-line px-4 py-2.5 text-[13px] last:border-b-0">
                    <span className="text-muted">{r.label}</span>
                    <span className="text-right font-medium">{r.value}</span>
                  </div>
                ))}
                {amount && (
                  <div className="flex items-center justify-between gap-4 bg-surface-3/50 px-4 py-3">
                    <span className="text-[13px] text-muted">Ước tính</span>
                    <span className={`text-[20px] font-semibold tabular-nums ${t.amount}`}>{amount}</span>
                  </div>
                )}
              </div>
            )}

            {cur.detail && (
              <pre className={`mx-6 mb-4 max-h-[220px] select-text overflow-auto whitespace-pre-wrap break-words rounded-xl border px-4 py-3 font-mono text-[12px] leading-relaxed text-fg ${cur.tone === "error" ? "border-err/25 bg-err/5" : "border-line bg-surface-2/60"}`}>{cur.detail}</pre>
            )}

            {cur.note && <p className="mx-6 mb-4 text-[12px] leading-snug text-subtle">{cur.note}</p>}

            <div className="flex justify-end gap-2.5 border-t border-line bg-surface-2/40 px-6 py-3.5">
              {!cur.single && <Btn variant="ghost" onClick={() => close(false)}>{cur.cancelLabel ?? "Hủy"}</Btn>}
              <Btn variant={t.btn} onClick={() => close(true)} autoFocus>{cur.confirmLabel ?? "Đồng ý"}</Btn>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </Ctx.Provider>
  );
}
