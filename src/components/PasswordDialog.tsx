"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Circle, KeyRound, Loader2, X } from "lucide-react";
import { Btn } from "./ui";
import { useToast } from "./Toast";
import { PASSWORD_RULES, apiError, passwordOk } from "@/lib/passwordPolicy";

/** Hộp đổi mật khẩu của chính mình. Xong thì các thiết bị khác bị đăng xuất. Đóng bằng X, Esc hoặc nút Hủy (không đóng khi bấm ra ngoài). */
export default function PasswordDialog({ hasPassword, onClose }: { hasPassword: boolean; onClose: () => void }) {
  const toast = useToast();
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [busy, onClose]);

  const valid = passwordOk(pw) && pw === again && (!hasPassword || cur.length > 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: hasPassword ? cur : undefined, newPassword: pw }),
      });
      if (!res.ok) { setErr(await apiError(res, "Không đổi được mật khẩu.")); setBusy(false); return; }
      toast({ title: "Đã đổi mật khẩu", desc: "Các thiết bị khác đã bị đăng xuất. Thiết bị này vẫn đăng nhập.", tone: "success" });
      onClose();
    } catch {
      setErr("Không kết nối được máy chủ. Thử lại sau.");
      setBusy(false);
    }
  };

  const input = "h-10 w-full rounded-lg border border-line-strong bg-surface px-3 text-[14px] outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15";

  return createPortal(
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/45 p-4 backdrop-blur-[2px]">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-label="Đổi mật khẩu" className="w-full max-w-[440px] overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-[0_30px_80px_-20px_rgb(20_24_45/0.55)]">
        <div className="flex items-start gap-3.5 px-6 pb-3 pt-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/12 text-accent"><KeyRound size={21} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold leading-snug">{hasPassword ? "Đổi mật khẩu" : "Đặt mật khẩu"}</h2>
            <p className="mt-1 text-[13px] leading-snug text-muted">Sau khi đổi, các thiết bị khác sẽ bị đăng xuất.</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Đóng" className="rounded-md p-1 text-subtle transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
        </div>

        <div className="space-y-3 px-6 pb-4">
          {hasPassword && <input type="password" autoComplete="current-password" placeholder="Mật khẩu hiện tại" value={cur} onChange={(e) => setCur(e.target.value)} className={input} autoFocus />}
          <input type="password" autoComplete="new-password" placeholder="Mật khẩu mới" value={pw} onChange={(e) => setPw(e.target.value)} className={input} autoFocus={!hasPassword} />
          <input type="password" autoComplete="new-password" placeholder="Nhập lại mật khẩu mới" value={again} onChange={(e) => setAgain(e.target.value)} className={input} />
          <ul className="grid grid-cols-1 gap-1 text-[12.5px]">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(pw);
              return <li key={r.label} className={`flex items-center gap-2 ${ok ? "text-ok" : "text-subtle"}`}>{ok ? <Check size={13} strokeWidth={3} /> : <Circle size={12} />}{r.label}</li>;
            })}
            <li className={`flex items-center gap-2 ${again && pw === again ? "text-ok" : "text-subtle"}`}>{again && pw === again ? <Check size={13} strokeWidth={3} /> : <Circle size={12} />}Hai lần nhập khớp nhau</li>
          </ul>
          {err && <div role="alert" className="rounded-lg bg-err/10 px-3 py-2 text-[13px] text-err ring-1 ring-err/25">{err}</div>}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-line bg-surface-2/40 px-6 py-3.5">
          <Btn type="button" variant="ghost" onClick={onClose} disabled={busy}>Hủy</Btn>
          <Btn type="submit" variant="primary" disabled={!valid || busy}>{busy ? <><Loader2 size={15} className="animate-spin" /> Đang lưu…</> : "Lưu mật khẩu"}</Btn>
        </div>
      </form>
    </div>,
    document.body,
  );
}
