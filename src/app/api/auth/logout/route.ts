import { NextResponse } from "next/server";
import { forwardToBackend } from "@/lib/backendBridge";

export async function POST(request: Request) {
  // Chế độ google: backend xóa cookie phiên (cookie httpOnly do backend đặt).
  if (process.env.NEXT_PUBLIC_AUTH_MODE === "google") return forwardToBackend(request, ["auth", "logout"]);
  const res = NextResponse.json({ ok: true });
  res.cookies.set("afs_session", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return res;
}
