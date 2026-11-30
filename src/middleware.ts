import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Chặn truy cập: chưa đăng nhập thì mọi trang đều chuyển về /login,
 * đã đăng nhập thì /login chuyển về Tất cả dự án.
 *
 * Dùng middleware.ts (edge) thay vì proxy.ts (Node): adapter OpenNext trên Cloudflare Workers
 * chưa chạy ổn proxy.ts khi request có cookie (lỗi `cookie.default.parse`). Next 16 sẽ in
 * cảnh báo "middleware deprecated", có thể bỏ qua cho tới khi adapter hỗ trợ proxy.ts.
 *
 * Hai chế độ:
 * - Chế độ google (có BACKEND_URL): hỏi backend (/api/auth/me) xem cookie phiên có hợp lệ không (đăng nhập Google thật).
 *   Kết quả được nhớ ngắn hạn để không gọi backend ở mọi lần chuyển trang.
 * - Chế độ mock: , chỉ kiểm cookie "afs_session" có tồn tại. KHÔNG phải bảo mật thật.
 */
const SESSION = "afs_session";
const memo = new Map<string, { ok: boolean; exp: number }>();

async function sessionValid(backend: string, cookie: string | undefined): Promise<boolean> {
  const key = cookie ?? "-";
  const hit = memo.get(key);
  if (hit && hit.exp > Date.now()) return hit.ok;
  let ok = false;
  try {
    const res = await fetch(`${backend}/api/auth/me`, {
      headers: cookie ? { cookie: `${SESSION}=${cookie}` } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
    ok = res.ok;
  } catch {
    ok = false;
  }
  if (memo.size > 500) memo.clear();
  memo.set(key, { ok, exp: Date.now() + (ok ? 30_000 : 5_000) });
  return ok;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Chỉ kiểm phiên qua backend khi đăng nhập Google thật. Chế độ mock vẫn chỉ kiểm cookie, dù BACKEND_URL có bật cho cầu /api.
  const backend = process.env.NEXT_PUBLIC_AUTH_MODE === "google" ? (process.env.BACKEND_URL ?? "").replace(/\/$/, "") : "";
  const cookie = request.cookies.get(SESSION)?.value;
  const authed = backend ? await sessionValid(backend, cookie) : request.cookies.has(SESSION);
  const isLogin = pathname === "/login";

  if (!authed && !isLogin) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (authed && isLogin) {
    return NextResponse.redirect(new URL("/projects", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Bỏ qua API, file tĩnh của Next, icon và mọi file ảnh/font trong public/
  // (trang login cần tải logo khi chưa có phiên đăng nhập).
  matcher: ["/((?!api|_next/static|_next/image|icon\\.svg|.*\\.(?:svg|png|jpe?g|gif|webp|ico|woff2?)$).*)"],
};
