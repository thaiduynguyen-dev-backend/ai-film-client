import { NextResponse } from "next/server";

// MOCK: chấp nhận mọi email hợp lệ + mật khẩu từ 6 ký tự. Thay bằng xác thực thật khi có backend.
export async function POST(request: Request) {
  // Chế độ Google: không cho đăng nhập giả bằng mật khẩu (mật khẩu thật sẽ làm sau qua Firebase).
  if (process.env.NEXT_PUBLIC_AUTH_MODE === "google") {
    return NextResponse.json({ error: "Password sign-in is not enabled yet. Please continue with Google." }, { status: 404 });
  }
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const remember = body?.remember !== false;

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid work email, e.g. name@aficaglobal.com." }, { status: 400 });
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("afs_session", "mock", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(remember ? { maxAge: 60 * 60 * 24 * 7 } : {}),
  });
  return res;
}
