import { NextResponse } from "next/server";

/**
 * Chuyển một request sang backend (BACKEND_URL) và trả lại phản hồi (gồm cả Set-Cookie).
 * Dùng chung cho cầu /api/* và các route đăng nhập/đăng xuất ở chế độ Google.
 */
const HOP = new Set(["host", "connection", "content-length", "transfer-encoding", "keep-alive", "upgrade", "te", "trailer", "x-forwarded-for", "x-real-ip"]);

/** IP của người dùng, theo proxy phía trước (Nginx, Cloudflare). Backend dùng nó để giới hạn số lần đăng nhập theo từng IP. */
function clientIp(req: Request): string | null {
  const h = req.headers;
  const cf = h.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return h.get("x-real-ip")?.trim() || null;
}

export async function forwardToBackend(req: Request, path: string[]): Promise<Response> {
  const backend = (process.env.BACKEND_URL ?? "").replace(/\/$/, "");
  if (!backend) return NextResponse.json({ message: "BACKEND_URL chưa được cấu hình ở client." }, { status: 503 });

  const url = new URL(req.url);
  const target = `${backend}/api/${path.map(encodeURIComponent).join("/")}${url.search}`;

  const headers = new Headers();
  req.headers.forEach((v, k) => { if (!HOP.has(k.toLowerCase())) headers.set(k, v); });
  const ip = clientIp(req);
  if (ip) headers.set("x-forwarded-for", ip);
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
