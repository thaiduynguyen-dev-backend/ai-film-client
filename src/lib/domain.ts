/* =====================================================================
   KIỂU DỮ LIỆU VÀ CẤU HÌNH DÙNG CHUNG (không chứa dữ liệu mẫu).
   Dữ liệu thật của từng tập đến từ kịch bản đã nhập (xem lib/episode.ts).
   ===================================================================== */

/** Giới hạn theo quy ước dự án (khớp skill v9). Tỉ lệ khung lấy từ dự án đang chọn, không đặt cứng ở đây. */
export const LIMITS = {
  maxClip: 15,
  maxShot: 5,
  charLimit: 15000,
  charTarget: 14500,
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
};

/** 12 khối của prompt video theo skill v9 */
export const BLOCKS = [
  "Materials", "REFERENCES", "CAST RULES", "SCENE", "SPATIAL LOCK", "START STATE",
  "CAMERA", "HARD RULES", "TIMELINE", "SOUND", "NEGATIVES + FINAL CHECK", "Lighting",
];

export const blockBudget: Record<string, string> = {
  Materials: "300–500",
  REFERENCES: "1.000–2.000",
  "CAST RULES": "~400",
  SCENE: "~700",
  "SPATIAL LOCK": "2.500–3.200",
  "START STATE": "~600",
  CAMERA: "~350",
  "HARD RULES": "~1.300",
  TIMELINE: "3.500–4.500",
  SOUND: "~800",
  "NEGATIVES + FINAL CHECK": "~700",
  Lighting: "~450",
};

/** Khung cuối thật của một clip, do người duyệt xem video rồi xác nhận */
export type Frame = {
  clip: string;
  confirmed: boolean;
  rows: { who: string; inFrame: "Trong" | "Ngoài"; left: string; right: string; pos: string; pose: string }[];
  unconfirmed?: string;
};
