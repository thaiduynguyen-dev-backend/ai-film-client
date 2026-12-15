"use client";

import { useCallback, useRef, useState } from "react";
import Logo from "./Logo";
import { GOOGLE_MODE, exchangeSession, firebaseSignOut, signInWithGoogle } from "@/lib/firebase";
import { ArrowRight, Check, ClipboardCheck, Eye, EyeOff, Lock, Mail, ShieldCheck, Loader2, Sparkles, Waypoints } from "lucide-react";

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4-13.5-9.7l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

const features = [
  { icon: Sparkles, text: "AI agent writes scripts and clip prompts, then checks them" },
  { icon: Waypoints, text: "Characters, props and voices linked by @name on one canvas" },
  { icon: ClipboardCheck, text: "You approve every step before a paid clip is sent" },
];

function Preview() {
  const cols = [
    { t: "TO REVIEW", c: "bg-slate-400", n: 2 },
    { t: "RUNNING", c: "bg-blue-500", n: 3 },
    { t: "DONE", c: "bg-emerald-500", n: 2 },
  ];
  return (
    <div className="relative mt-9">
      {/* thông báo nổi */}
      <div className="float absolute -top-9 right-2 z-10 flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 shadow-xl shadow-blue-900/25">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><Check size={15} strokeWidth={3} /></span>
        <div className="leading-tight">
          <div className="text-[12px] font-semibold text-slate-800">Last frame confirmed</div>
          <div className="text-[11px] text-slate-500">Clip 2 · unlocks clip 3</div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white/95 shadow-2xl shadow-blue-950/30 ring-1 ring-white/50">
        <div className="flex items-center gap-1.5 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /><span className="h-2.5 w-2.5 rounded-full bg-sky-400" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="mx-auto rounded-md bg-slate-100 px-3 py-0.5 font-mono text-[10px] text-slate-500">film.affica.app/board</span>
        </div>
        <div className="bg-slate-50 p-3.5">
          <div className="grid grid-cols-3 gap-2.5">
            {[
              ["CLIPS", "18", "text-blue-600", "bg-blue-500", 70],
              ["APPROVED", "88%", "text-emerald-600", "bg-emerald-500", 88],
              ["GATES", "3/10", "text-sky-600", "bg-sky-500", 30],
            ].map(([k, v, tc, bc, w]) => (
              <div key={k as string} className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                <div className="text-[9px] font-semibold tracking-wider text-slate-500">{k}</div>
                <div className={`mt-0.5 text-[20px] font-bold leading-tight ${tc}`}>{v}</div>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${bc}`} style={{ width: `${w}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2.5">
            {cols.map((c) => (
              <div key={c.t} className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/70">
                <div className="flex items-center gap-1.5 text-[9px] font-semibold tracking-wider text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${c.c}`} />{c.t}</div>
                <div className="mt-2 space-y-1.5">
                  {Array.from({ length: c.n }, (_, i) => (
                    <div key={i} className="rounded-md bg-slate-50 p-2 ring-1 ring-slate-100">
                      <div className="h-1.5 w-4/5 rounded-full bg-slate-200" />
                      <div className="mt-1.5 flex items-center justify-between">
                        <div className="h-1.5 w-2/5 rounded-full bg-slate-100" />
                        <span className="h-2 w-2 rounded-full bg-sky-400" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="h-7" />
        </div>
      </div>

      {/* thành viên */}
      <div style={{ "--d": "-2.5s" } as React.CSSProperties} className="float absolute -bottom-4 left-3 flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3.5 shadow-xl shadow-blue-950/25">
        <div className="flex -space-x-2">
          {[["LN", "from-cyan-500 to-sky-500"], ["MT", "from-sky-500 to-blue-600"], ["HD", "from-indigo-500 to-blue-600"], ["QT", "from-teal-400 to-cyan-500"]].map(([n, g]) => (
            <span key={n} className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br ${g} text-[8.5px] font-bold text-white ring-2 ring-white`}>{n}</span>
          ))}
        </div>
        <span className="text-[12px] font-semibold text-slate-700">12 members</span>
      </div>
    </div>
  );
}

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const tiltRef = useRef<HTMLDivElement>(null);

  const enter = useCallback(() => {
    // Only allow returning to an internal path (prevents open redirect)
    const next = new URLSearchParams(window.location.search).get("next");
    window.location.assign(next && next.startsWith("/") && !next.startsWith("//") ? next : "/home");
  }, []);

  const login = async (body: { email: string; password: string; remember: boolean }) => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          res.status === 401 ? "Incorrect email or password."
          : res.status === 403 ? "This email can't sign in here. Use your company email, and ask an admin if your account is inactive."
          : res.status === 429 ? "Too many attempts. Please wait a minute and try again."
          : data.error ?? "Sign-in failed. Please try again.",
        );
        setBusy(false);
        return;
      }
      setDone(true);
      window.setTimeout(enter, 650);
    } catch {
      setError("Cannot reach the server. Please try again.");
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid work email, e.g. name@aficaglobal.com.");
    // Chế độ thật: để server quyết định đúng/sai. Chỉ chế độ thử mới kiểm độ dài ở đây.
    if (!password) return setError("Enter your password.");
    if (!GOOGLE_MODE && password.length < 6) return setError("Password must be at least 6 characters.");
    login({ email, password, remember });
  };

  const friendly = (r: { status: number; message: string }) =>
    r.status === 403 ? "This Google account can't sign in. Use your company email, and ask an admin to add it if you're new."
    : r.status === 429 ? "Too many attempts. Please wait a minute and try again."
    : r.status === 401 ? "Google sign-in could not be verified. Please try again."
    : r.message;

  const google = async () => {
    // Chế độ mock (chưa có backend): đăng nhập bằng tài khoản mẫu
    if (!GOOGLE_MODE) return login({ email: "google.user@aficaglobal.com", password: "google-sso", remember: true });
    setBusy(true);
    setError("");
    try {
      const idToken = await signInWithGoogle();
      const r = await exchangeSession(idToken);
      if (!r.ok) {
        await firebaseSignOut();
        setError(friendly(r));
        setBusy(false);
        return;
      }
      // Phiên do backend giữ (cookie httpOnly). Thoát Firebase ở trình duyệt để việc đăng xuất/đổi mật khẩu có hiệu lực ở mọi nơi.
      await firebaseSignOut();
      setDone(true);
      window.setTimeout(enter, 650);
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") setError("");
      else if (code === "auth/popup-blocked") setError("The sign-in window was blocked. Allow pop-ups for this site and try again.");
      else if (code === "auth/configuration-not-found" || code === "auth/operation-not-allowed") setError("Google sign-in isn't enabled in Firebase yet. Ask an admin to turn on the Google provider (Authentication > Sign-in method).");
      else if (code === "auth/unauthorized-domain") setError("This website address isn't allowed for Google sign-in yet. Ask an admin to add it in Firebase.");
      else setError("Google sign-in failed. Please try again.");
      setBusy(false);
    }
  };

  const field =
    "h-[46px] w-full rounded-xl border bg-white pl-11 pr-4 text-[15px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15";

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f3f4f8] bg-[radial-gradient(900px_420px_at_85%_-10%,rgba(47,140,255,0.10),transparent_60%),radial-gradient(700px_380px_at_0%_110%,rgba(90,169,255,0.10),transparent_60%)] p-5 text-slate-900" style={{ colorScheme: "light" }}>
      <div className="drift pointer-events-none absolute -left-24 top-10 h-96 w-96 rounded-full bg-blue-300/25 blur-3xl" />
      <div className="drift pointer-events-none absolute -right-20 bottom-0 h-96 w-96 rounded-full bg-sky-300/25 blur-3xl" style={{ animationDelay: "-7s" }} />
      <div className="reveal relative grid w-full max-w-[1150px] overflow-hidden rounded-[28px] bg-white shadow-[0_30px_80px_-30px_rgba(30,35,60,0.35)] lg:min-h-[725px] lg:grid-cols-[1fr_1.02fr]">
        {/* ===== Trái: form ===== */}
        <div className="flex flex-col px-8 pb-8 pt-8 sm:px-14">
          <div className="reveal self-start"><Logo size="xs" /></div>

          <div className="stagger mx-auto my-auto w-full max-w-[384px] py-8">
            <div className="text-[11.5px] font-semibold uppercase tracking-[0.18em] text-blue-600">Affica AI Film Studio</div>
            <h1 className="mt-2 text-[34px] font-bold leading-tight tracking-tight">Welcome back</h1>
            <p className="mt-2 text-[14.5px] text-slate-500">Sign in to manage projects, assets and episodes.</p>

            <form onSubmit={submit} className="stagger mt-8 space-y-4" noValidate>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-medium text-slate-700">Work email</span>
                <div className="relative">
                  <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@aficaglobal.com"
                    className={`${field} ${error && !/^\S+@\S+\.\S+$/.test(email) ? "border-rose-400" : "border-slate-200"}`}
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-slate-700">
                  Password
                  <button type="button" onClick={() => setError("Ask an admin to reset your password, or continue with Google.")} className="font-medium text-blue-600 hover:underline">Forgot password?</button>
                </span>
                <div className="relative">
                  <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`${field} pr-12 ${error && !password ? "border-rose-400" : "border-slate-200"}`}
                  />
                  <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:text-slate-700" aria-label={show ? "Hide password" : "Show password"}>
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 text-[14px] text-slate-600">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-4 w-4 rounded" style={{ accentColor: "#2f8cff" }} />
                Remember me
              </label>

              {error && <div key={error} role="alert" className="no-reveal shake rounded-lg bg-rose-50 px-3.5 py-2.5 text-[13px] text-rose-600 ring-1 ring-rose-200">{error}</div>}

              <button
                type="submit"
                disabled={busy}
                className="btn-shine group/btn flex h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(31,111,224,0.7)] transition hover:-translate-y-px hover:shadow-[0_16px_30px_-12px_rgba(31,111,224,0.8)] active:translate-y-0 active:scale-[0.99] disabled:opacity-90"
              >
                {done ? <><Check size={18} strokeWidth={3} className="pop" /> Signed in</> : busy ? <><Loader2 size={18} className="animate-spin" /> Signing in…</> : <>Sign in <ArrowRight size={17} className="transition-transform group-hover/btn:translate-x-0.5" /></>}
              </button>

              <div className="flex items-center gap-3 text-[12.5px] text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" />
              </div>

              <button type="button" onClick={google} disabled={busy} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-[15px] font-medium text-slate-800 transition hover:bg-slate-50 active:scale-[0.99]">
                <GoogleIcon /> Continue with Google
              </button>
            </form>
          </div>

          <div className="reveal flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-slate-500" style={{ "--i": 9 } as React.CSSProperties}>
            <span>© 2026 Affica Global Technology</span>
            <span className="flex items-center gap-1.5"><ShieldCheck size={14} /> For internal staff only</span>
          </div>
        </div>

        {/* ===== Phải: panel thương hiệu ===== */}
        <div
          className="relative hidden overflow-hidden bg-[linear-gradient(135deg,#5aa9ff_0%,#2f8cff_38%,#1f6fe0_70%,#1a5fc4_100%)] p-12 text-white lg:block"
          onMouseMove={(e) => {
            const el = tiltRef.current;
            if (!el) return;
            const r = e.currentTarget.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width - 0.5;
            const y = (e.clientY - r.top) / r.height - 0.5;
            el.style.setProperty("--ry", `${x * 7}deg`);
            el.style.setProperty("--rx", `${-y * 6}deg`);
          }}
          onMouseLeave={() => { tiltRef.current?.style.setProperty("--ry", "0deg"); tiltRef.current?.style.setProperty("--rx", "0deg"); }}
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.18]"
            style={{ backgroundImage: "linear-gradient(rgba(255,255,255,.55) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.55) 1px,transparent 1px)", backgroundSize: "34px 34px", maskImage: "linear-gradient(135deg,black,transparent 75%)" }}
          />
          <div className="drift pointer-events-none absolute -right-28 -top-28 h-80 w-80 rounded-full bg-white/15 blur-3xl" />
          <div className="drift pointer-events-none absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-rose-500/25 blur-3xl" style={{ animationDelay: "-6s" }} />

          <div className="stagger relative">
            <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/20 px-3 py-1.5 text-[12px] font-semibold ring-1 ring-white/25 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-white" /> Internal · Affica Global Technology
            </span>
            <h2 className="mt-5 text-[36px] font-bold leading-[1.12] tracking-tight [text-wrap:balance]">
              From idea to final cut, all in one place.
            </h2>

            <ul className="stagger mt-7 space-y-3.5">
              {features.map((f) => (
                <li key={f.text} className="flex items-center gap-3 text-[15.5px] text-white/95">
                  <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg bg-white/20 ring-1 ring-white/25"><f.icon size={17} /></span>
                  {f.text}
                </li>
              ))}
            </ul>

            <div ref={tiltRef} className="transition-transform duration-300 ease-out will-change-transform" style={{ transform: "perspective(1100px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg))" }}>
              <Preview />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
