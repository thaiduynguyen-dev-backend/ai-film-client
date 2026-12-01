/** Tải xuống từ trình duyệt: văn bản tạo tại chỗ, còn ảnh/video/audio lấy qua link rồi lưu. */
function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function downloadText(text: string, name: string) {
  save(new Blob([text], { type: "text/plain;charset=utf-8" }), name);
}

/** Trả về false nếu phải mở link ở tab mới (link ngoài không cho tải trực tiếp, ví dụ R2 chưa bật CORS). */
export async function downloadUrl(url: string, name: string): Promise<boolean> {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    save(await r.blob(), name);
    return true;
  } catch {
    window.open(url, "_blank", "noopener");
    return false;
  }
}

export const extOf = (fileName: string | undefined, fallback: string) => /\.([A-Za-z0-9]{2,4})$/.exec(fileName ?? "")?.[1]?.toLowerCase() ?? fallback;
