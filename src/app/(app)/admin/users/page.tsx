"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, Plus, ShieldAlert, Users } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Td, Th } from "@/components/ui";
import { useAlert, useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";
import { ROLE_LABEL, useMe, type Me } from "@/lib/me";
import { PASSWORD_RULES, apiError, passwordOk } from "@/lib/passwordPolicy";

type U = { id: string; email: string; name: string | null; role: Me["role"]; active: boolean; hasPassword: boolean; lastLoginAt: string | null };
const ROLES: Me["role"][] = ["admin", "editor", "reviewer"];
const input = "h-9 rounded-lg border border-line-strong bg-surface px-3 text-[13.5px] outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15";
const when = (s: string | null) => (s ? new Date(s).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "Chưa đăng nhập");

/** Quản lý người dùng: thêm email được phép, đổi vai trò, khóa/mở, đặt lại mật khẩu. Chỉ admin. */
export default function UsersPage() {
  const me = useMe();
  const toast = useToast();
  const confirm = useConfirm();
  const alert = useAlert();
  const [list, setList] = useState<U[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [nu, setNu] = useState({ email: "", name: "", role: "editor" as Me["role"], password: "" });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/users");
      if (!res.ok) { setError(await apiError(res, "Không tải được danh sách.")); return; }
      setList(await res.json());
      setError("");
    } catch { setError("Không kết nối được máy chủ."); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (me?.role === "admin") load(); }, [me, load]);

  const send = async (key: string, url: string, method: string, body: unknown) => {
    setBusy(key);
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) { await alert({ title: "Không thực hiện được", desc: await apiError(res, "Có lỗi xảy ra.") }); return null; }
      return await res.json();
    } catch { await alert({ title: "Không kết nối được máy chủ" }); return null; }
    finally { setBusy(null); }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await send("add", "/api/users", "POST", { email: nu.email, name: nu.name || undefined, role: nu.role, password: nu.password || undefined });
    if (r) { toast({ title: `Đã thêm ${r.email}`, tone: "success" }); setNu({ email: "", name: "", role: "editor", password: "" }); load(); }
  };

  const patch = async (u: U, p: Partial<Pick<U, "role" | "active">>) => {
    if (p.active === false && !(await confirm({ title: `Khóa ${u.email}?`, desc: "Người này bị đăng xuất và không đăng nhập được nữa cho tới khi được mở lại.", tone: "warn", confirmLabel: "Khóa" }))) return;
    if (await send(u.id, `/api/users/${u.id}`, "PATCH", p)) load();
  };

  const reset = async (u: U) => {
    if (!(await confirm({ title: `Đặt lại mật khẩu cho ${u.email}?`, desc: "Server sẽ tạo một mật khẩu tạm ngẫu nhiên. Người này bị đăng xuất khỏi mọi thiết bị.", tone: "warn", confirmLabel: "Đặt lại" }))) return;
    const r = await send(u.id, `/api/users/${u.id}/reset-password`, "POST", {});
    if (r?.generatedPassword) {
      await alert({ title: "Đã đặt lại mật khẩu", tone: "info", desc: `Gửi mật khẩu tạm này cho ${u.email}. Nó chỉ hiện một lần, đóng hộp này là không xem lại được. Bảo họ đổi mật khẩu sau khi đăng nhập.`, detail: r.generatedPassword, confirmLabel: "Đã chép xong" });
      load();
    }
  };

  if (me && me.role !== "admin") {
    return <Page><PageHeader icon={ShieldAlert} title="Không có quyền" desc="Chỉ admin mới quản lý được người dùng." /></Page>;
  }

  const weak = nu.password !== "" && !passwordOk(nu.password);

  return (
    <Page>
      <PageHeader icon={Users} eyebrow="Quản trị" title="Người dùng" desc="Chỉ email trong danh sách này (và thuộc domain công ty) mới đăng nhập được. Đăng nhập Google không tự tạo tài khoản." />

      <Card title="Thêm người dùng" desc="Có thể để trống mật khẩu: người đó đăng nhập bằng Google, hoặc admin đặt lại mật khẩu sau.">
        <form onSubmit={add} className="flex flex-wrap items-start gap-2.5 px-5 pb-5">
          <input className={`${input} w-full sm:w-[260px]`} type="email" placeholder="email@aficaglobal.com" value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} required />
          <input className={`${input} w-full sm:w-[180px]`} placeholder="Tên (tùy chọn)" value={nu.name} onChange={(e) => setNu({ ...nu, name: e.target.value })} />
          <select className={input} value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value as Me["role"] })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
          <div>
            <input className={`${input} w-full sm:w-[210px] ${weak ? "border-err" : ""}`} type="password" autoComplete="new-password" placeholder="Mật khẩu (tùy chọn)" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
            {weak && <div className="mt-1 max-w-[260px] text-[11.5px] text-err">{PASSWORD_RULES.filter((r) => !r.test(nu.password)).map((r) => r.label).join(" · ")}</div>}
          </div>
          <Btn type="submit" variant="primary" icon={Plus} disabled={busy === "add" || weak || !nu.email}>Thêm</Btn>
        </form>
      </Card>

      <Card className="mt-5" title="Danh sách" desc={list ? `${list.length} tài khoản` : undefined}>
        {error && <div className="mx-5 mb-4 rounded-lg bg-err/10 px-3 py-2 text-[13px] text-err ring-1 ring-err/25">{error}</div>}
        {!list && !error && <div className="flex items-center gap-2 px-5 pb-5 text-sm text-muted"><Loader2 size={15} className="animate-spin" /> Đang tải…</div>}
        {list && (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left">
            <thead><tr><Th>Email</Th><Th>Vai trò</Th><Th>Trạng thái</Th><Th>Mật khẩu</Th><Th>Đăng nhập gần nhất</Th><Th className="text-right">Thao tác</Th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <Td><div className="font-medium">{u.email}</div>{u.name && <div className="text-xs text-muted">{u.name}</div>}</Td>
                  <Td>
                    <select className={`${input} h-8`} value={u.role} disabled={busy === u.id || u.id === me?.id} title={u.id === me?.id ? "Không tự đổi vai trò của mình" : undefined} onChange={(e) => patch(u, { role: e.target.value as Me["role"] })}>
                      {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                    </select>
                  </Td>
                  <Td><Badge tone={u.active ? "ok" : "idle"}>{u.active ? "Hoạt động" : "Đã khóa"}</Badge></Td>
                  <Td><Badge tone={u.hasPassword ? "info" : "idle"} dot={false}>{u.hasPassword ? "Đã đặt" : "Chưa đặt"}</Badge></Td>
                  <Td className="text-[13px] text-muted">{when(u.lastLoginAt)}</Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Btn size="sm" icon={KeyRound} disabled={busy === u.id} onClick={() => reset(u)}>Đặt lại mật khẩu</Btn>
                      {u.id !== me?.id && <Btn size="sm" variant={u.active ? "danger" : "secondary"} disabled={busy === u.id} onClick={() => patch(u, { active: !u.active })}>{u.active ? "Khóa" : "Mở khóa"}</Btn>}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
    </Page>
  );
}
