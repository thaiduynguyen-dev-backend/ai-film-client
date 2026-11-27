import { NextResponse } from "next/server";

/**
 * Cầu chuyển /api/* sang backend (BACKEND_URL). Nhờ vậy trình duyệt chỉ nói chuyện với một nguồn,
 * cookie phiên đặt cùng nguồn với giao diện, không cần cấu hình CORS, địa chỉ backend không lộ ra ngoài.
 *
 * Các route cụ thể hơn (như /api/auth/login, /api/auth/logout) được Next ưu tiên trước route này.
 */
const HOP = new Set(["host", "connection", "content-length", "transfer-encoding", "keep-alive", "upgrade", "te", "trailer"]);

async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const backend = (process.env.BACKEND_URL ?? "").replace(/\/$/, "");
  if (!backend) return NextResponse.json({ message: "BACKEND_URL chưa được cấu hình ở client." }, { status: 503 });

  const { path } = await ctx.params;
  const url = new URL(req.url);
  const target = `${backend}/api/${path.map(encodeURIComponent).join("/")}${url.search}`;

  const headers = new Headers();
  req.headers.forEach((v, k) => { if (!HOP.has(k.toLowerCase())) headers.set(k, v); });
  const body = req.method === "GET" || req.method === "HEAD" ? undefined : await req.arrayBuffer();

  let res: Response;
  try {
    res = await fetch(target, { method: req.method, headers, body, redirect: "manual", cache: "no-store" });
  } catch {
    return NextResponse.json({ message: "Không kết nối được backend." }, { status: 502 });
  }

  const out = new Headers();
  const ct = res.headers.get("content-type");
  if (ct) out.set("content-type", ct);
  for (const c of res.headers.getSetCookie()) out.append("set-cookie", c);
  return new Response(res.body, { status: res.status, headers: out });
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
