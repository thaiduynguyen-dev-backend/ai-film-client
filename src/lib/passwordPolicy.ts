/** Luật mật khẩu (giống hệt server): tối thiểu 8 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt. Server vẫn kiểm lại. */
export const PASSWORD_RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: "Tối thiểu 8 ký tự", test: (p) => p.length >= 8 },
  { label: "Có chữ hoa", test: (p) => /\p{Lu}/u.test(p) },
  { label: "Có chữ thường", test: (p) => /\p{Ll}/u.test(p) },
  { label: "Có chữ số", test: (p) => /\p{Nd}/u.test(p) },
  { label: "Có ký tự đặc biệt (! @ # $ %...)", test: (p) => /[^\p{L}\p{Nd}]/u.test(p) },
];

export const passwordOk = (p: string) => PASSWORD_RULES.every((r) => r.test(p));

/** Lấy thông báo lỗi từ phản hồi của server (Nest trả message là chuỗi hoặc mảng). */
export async function apiError(res: Response, fallback: string): Promise<string> {
  const d = await res.json().catch(() => ({}));
  const m = Array.isArray(d.message) ? d.message.join(", ") : d.message ?? d.error;
  return res.status === 429 ? "Thử quá nhiều lần. Vui lòng đợi một phút rồi thử lại." : m || fallback;
}
