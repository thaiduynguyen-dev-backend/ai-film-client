/* =====================================================================
   BẢNG MÀU DÙNG CHUNG
   Nguyên tắc: một màu nhấn duy nhất là cam Affica, các màu phụ chỉ lấy từ
   họ ấm (hổ phách, gỉ sắt) và một màu bù xanh mòng két trầm. Không dùng
   tím, hồng, xanh dương, xanh lá tươi cho trang trí. Xanh lá, vàng, đỏ chỉ
   dành cho trạng thái (đạt, cảnh báo, lỗi).
   ===================================================================== */

/** Màu phân biệt từng shot: cam, mòng két, hổ phách, gỉ sắt, xám xanh. */
export const SHOT_COLORS = ["#e8590c", "#0f766e", "#c08a16", "#a8431a", "#4f7f86"];

/** Màu cho 12 khối prompt trên thanh ngân sách ký tự. */
const BLOCK_COLORS = ["#e8590c", "#0f766e", "#c08a16", "#a8431a", "#4f7f86", "#d97706", "#115e59", "#92400e", "#0d9488", "#b45309", "#7c6a58", "#c2410c"];
export const blockColor = (i: number) => BLOCK_COLORS[i % BLOCK_COLORS.length];

/** Màu điểm đánh dấu nhân vật trên sơ đồ mặt bằng. */
export const MARKER_COLORS = ["#e8590c", "#0f766e", "#c08a16", "#a8431a"];

/** Tông cho ảnh giả (poster): cam, hổ phách, gỉ sắt và mòng két làm màu bù. */
export const POSTER_HUES = [22, 32, 12, 190, 200, 42];
