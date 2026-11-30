/* =====================================================================
   PROMPT: lưu theo phiên bản, so sánh khác biệt.
   Theo skill dựng phim: prompt thật chỉ có ở cấp CLIP (12 khối). "Prompt của một shot"
   là các đoạn tương ứng trong SPATIAL LOCK, TIMELINE và SOUND.
   ===================================================================== */
import { BLOCKS } from "./domain";

export const PROMPT_LIMIT = 15000;
export const PROMPT_TARGET = 14500;

export const totalChars = (b: Record<string, string>) => BLOCKS.reduce((a, k) => a + (b[k]?.length ?? 0), 0);
export const fullText = (b: Record<string, string>) => BLOCKS.map((k) => `### ${k}\n${b[k] ?? ""}`).join("\n\n");

/* ---------- Phiên bản ---------- */
export type Outcome = "Chưa gửi" | "Chờ chạy" | "Đang chạy" | "Thành công" | "Bị chặn" | "Lỗi hình ảnh";

export type PromptVersion = {
  id: string; clip: string; v: number; createdAt: string; author: string;
  note: string; symptom?: string;
  /** khối đã đổi so với phiên bản liền trước */
  changed: string[];
  blocks: Record<string, string>;
  checks: { errors: number; warns: number };
  taskId?: string; outcome: Outcome; active: boolean;
};

export function changedBlocks(a: Record<string, string>, b: Record<string, string>): string[] {
  return BLOCKS.filter((k) => (a[k] ?? "") !== (b[k] ?? ""));
}

/* ---------- Diff theo dòng (LCS) ---------- */
export type DiffRow = { type: "same" | "add" | "del"; text: string };

export function diffLines(a: string, b: string): DiffRow[] {
  const A = a.split("\n"), B = b.split("\n");
  const m = A.length, n = B.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffRow[] = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (A[i] === B[j]) { out.push({ type: "same", text: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ type: "del", text: A[i++] });
    else out.push({ type: "add", text: B[j++] });
  }
  while (i < m) out.push({ type: "del", text: A[i++] });
  while (j < n) out.push({ type: "add", text: B[j++] });
  return out;
}

/** Nguyên nhân phổ biến → khối cần đổi (rút từ Phụ lục B của tài liệu yêu cầu) */
export const SYMPTOMS = [
  "Khoảng dừng giữa hai hành động",
  "Vai hoặc người che mặt người nói",
  "Đồ không mong muốn sau lưng người nói",
  "Khung đầu sai hướng",
  "Phòng mất trần, lộ trời",
  "Đồ vật nhân đôi",
  "Nhân vật đổi trang phục",
  "Giọng không ổn định",
  "Bị chặn \"nội dung không phù hợp\"",
  "Prompt bị cắt cuối",
] as const;

/** Lỗi kiểm duyệt được đổi nhiều khối cùng lúc; các lỗi khác chỉ nên đổi một khối. */
export const MULTI_BLOCK_OK = "Bị chặn \"nội dung không phù hợp\"";
