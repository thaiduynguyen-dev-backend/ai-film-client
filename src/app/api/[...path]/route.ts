import { forwardToBackend } from "@/lib/backendBridge";

/**
 * Cầu chuyển /api/* sang backend (BACKEND_URL). Nhờ vậy trình duyệt chỉ nói chuyện với một nguồn,
 * cookie phiên đặt cùng nguồn với giao diện, không cần cấu hình CORS, địa chỉ backend không lộ ra ngoài.
 *
 * Các route cụ thể hơn (như /api/auth/login, /api/auth/logout) được Next ưu tiên trước route này.
 */
async function forward(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  return forwardToBackend(req, path);
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
