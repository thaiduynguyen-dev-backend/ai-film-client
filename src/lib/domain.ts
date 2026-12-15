/* =====================================================================
   KIỂU DỮ LIỆU VÀ CẤU HÌNH DÙNG CHUNG (không chứa dữ liệu mẫu).
   Dữ liệu thật của từng tập đến từ kịch bản đã nhập (xem lib/episode.ts).
   ===================================================================== */

/** Giới hạn theo quy ước dự án (khớp skill v9). Tỉ lệ khung lấy từ dự án đang chọn, không đặt cứng ở đây. */
export const LIMITS = {
  maxClip: 15,
  maxShot: 5,
  /** Prompt ver 35 (mẫu vàng): tối đa 4.000 ký tự (kiem_mau_vang M08), mẫu vàng khoảng 3.400 */
  charLimit: 4000,
  charTarget: 3500,
} as const;

export type GateStatus = "done" | "active" | "todo" | "locked";
export type Gate = { key: string; label: string; status: GateStatus; by: string; at: string; href: string };

export type Asset = {
  id: string;
  type: "Nhân vật" | "Trang phục" | "Đạo cụ" | "Giấy tờ" | "Địa điểm";
  name: string;
  usedIn: string;
  ratio: string;
  status: "Chưa tạo" | "Chờ duyệt" | "Đã duyệt" | "Cần tạo lại";
  versions: number;
  /** Ảnh đã tải lên R2 (khóa tệp) */
  image?: { key: string; fileName: string };
  note?: string;
  /** Nguồn ảnh với ModelArk: ảnh do model tạo, asset:// đã cấp phép, hoặc tải lên trực tiếp (ảnh mặt người thật sẽ bị chặn) */
  src?: "model" | "asset" | "upload";
  /** Prompt ảnh (tiếng Anh) lấy từ tab Ảnh tham chiếu của xlsx, dùng để tạo ảnh bằng Seedream */
  prompt?: string;
};

export type Voice = { name: string; who: string; desc: string; state: "Đã tạo" | "Chưa tạo"; /** File audio đã tải lên R2 */ file?: { key: string; fileName: string } };

export type Check = { code: string; level: "ERROR" | "WARN"; msg: string; where: string };

/** Kết quả lần chạy mới nhất của clip (hiện là mô phỏng, xem lib/runs.ts) */
export type ClipRun = {
  id: string; version: number; draft: boolean; status: "running" | "succeeded" | "failed"; progress: number;
  cost: number; model: string; res: string; dur: number; videoUrl: string | null;
  /** Số lần đã chạy */
  count: number;
  /** Đã có bản chạy thật (không phải bản thử) thành công, và đã xác nhận khung cuối chưa */
  fullDone: boolean; fullConfirmed: boolean;
  simulated: boolean;
  /** Mã lần gửi thật dùng để ghép tập: bản thật (không phải bản thử) mới nhất, không có thì bản thử mới nhất */
  exportTaskId?: string;
  /** exportTaskId đang là bản thử 480p */
  exportDraft?: boolean;
  /** Mã lần gửi thật thành công mới nhất (bản thử hay bản thật), dùng để lấy khung cuối gốc của BytePlus */
  lastTaskId?: string;
  /** Bản thử (draft) thật đã xong mới nhất: dùng để render bản cuối 1080p. done = đã có bản cuối render từ nó. */
  draftFinal?: { runId: string; expiresAt: number | null; done: boolean };
  /** Khung cuối do BytePlus trả về (chỉ clip gửi thật) */
  lastFrameUrl?: string;
  /** Lý do khi clip gửi thật không thành công (lỗi, bị chặn kiểm duyệt, hủy) */
  error?: { code: string; message: string };
};

export type Clip = {
  id: string;
  scene: string;
  dur: number;
  shots: number;
  refs: string[];
  audio: string[];
  risk: "Thấp" | "Trung bình" | "Cao";
  status: "Nháp" | "Sẵn sàng" | "Đang chạy" | "Thành công" | "Lỗi" | "Bị chặn";
  versions: number;
  checks: Check[];
  blocks: Record<string, string>;
  dependsOn?: string;
  run?: ClipRun;
  /** Clip tự tạo trên canvas (không đi theo 12 khối của kịch bản, prompt là một đoạn tự do) */
  free?: boolean;
  /** Prompt nhập từ file xlsx không theo 6 khối 【...】 (ví dụ bản skill tiếng Anh): giữ nguyên cả đoạn, sửa như prompt tự do nhưng clip vẫn thuộc kịch bản */
  plain?: string;
};

/** Các khối của prompt video theo mẫu vàng ver 35 (tiêu đề 【...】 trong prompt) */
export const BLOCKS = [
  "Generation Goal", "Reference Asset Roles", "Subjects and Relationships",
  "Event Script", "Sound", "Maintain Consistency",
];
/** Khối mô tả từng shot (người dùng sửa chính ở đây) */
export const TIMELINE_BLOCK = "Event Script";
/** Khối vai trò từng ảnh và audio tham chiếu (tool tự ghép theo các @Tên đã nối) */
export const REFS_BLOCK = "Reference Asset Roles";

export const blockBudget: Record<string, string> = {
  "Generation Goal": "~300",
  "Reference Asset Roles": "~900",
  "Subjects and Relationships": "~500",
  "Event Script": "~1.700",
  Sound: "~200",
  "Maintain Consistency": "~100",
};

/** Khung cuối thật của một clip, do người duyệt xem video rồi xác nhận */
export type Frame = {
  clip: string;
  confirmed: boolean;
  rows: { who: string; inFrame: "Trong" | "Ngoài"; left: string; right: string; pos: string; pose: string }[];
  unconfirmed?: string;
};
