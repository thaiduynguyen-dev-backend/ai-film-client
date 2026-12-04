import type { ModelId, Resolution } from "./ark";

/* =====================================================================
   SHOT, KHUNG HÌNH, GÓI THAM CHIẾU, TÁC VỤ API: KIỂU DỮ LIỆU.
   - Một clip = một lần gọi API (nhiều shot nằm trong prompt).
   - API chỉ trả video của cả clip, nên khung cuối từng shot được CẮT từ video
     tại mốc kết thúc shot (mốc nằm sẵn trong timeline của prompt).
   Chưa có dữ liệu thật: shot sẽ có khi prompt được soạn, khung hình và tác vụ có khi clip chạy.
   ===================================================================== */

export type SizeClass = "wide" | "medium" | "close" | "insert";
export const SIZE_CLASS_LABEL: Record<SizeClass, string> = { wide: "Wide", medium: "Medium", close: "Close", insert: "Insert" };
export type Screen = "L" | "C" | "R";
export const SCREEN_LABEL: Record<Screen, string> = { L: "Trái màn", C: "Giữa", R: "Phải màn" };

export type CharState = { who: string; screen: Screen; lh: string; rh: string; pose: string };
export type Shot = {
  id: string; clip: string; n: number; start: number; end: number;
  size: string; sizeClass: SizeClass; angle: string; move: string; station: string;
  action: string; dialog?: { who: string; text: string };
  /** Trạng thái nhân vật ở CUỐI shot */
  chars: CharState[];
  /** Bên màn hình ở ĐẦU shot khi khác cuối shot trước (dùng để phát hiện đảo trục 180°) */
  startScreen?: Record<string, Screen>;
};

/** Shot của các clip. Rỗng cho tới khi có prompt thật để tách shot. */
export const shots: Shot[] = [];

export type FrameSource = "extracted" | "api-last" | "upload" | "ai-angle";
export const FRAME_SOURCE_LABEL: Record<FrameSource, string> = {
  extracted: "Cắt từ video", "api-last": "API last_frame", upload: "Tải lên", "ai-angle": "Góc phụ (AI)",
};

export type Frame = {
  id: string; shot: string; label: string; t: number; source: FrameSource;
  angle: string; sizeClass: SizeClass; station: string; approved: boolean;
};

export const initialFrames: Frame[] = [];

/** Gói reference đính kèm cho từng clip: danh sách id khung (thứ tự = thứ tự đính kèm). */
export const initialPacks: Record<string, string[]> = {};

export type TaskStatus = "queued" | "running" | "succeeded" | "failed" | "expired" | "cancelled";
export type Task = {
  id: string; clip: string; version: number; model: string; modelId: ModelId; res: Resolution; status: TaskStatus;
  progress: number; submitted: string; dur: number;
  /** usage.completion_tokens của BytePlus. Với tác vụ chưa xong là số ước tính. */
  tokens: number;
  cost: number; expiresInH?: number;
  /** Video và khung cuối đã hết hạn 24 giờ ở BytePlus nhưng đã có bản lưu */
  urlExpired?: boolean;
  /** Chạy thử (draft): chỉ 480p, tính phí theo giá 480p */
  draft?: boolean;
  /** Mã lỗi BytePlus (error.code) */
  errorCode?: string;
};

export const initialTasks: Task[] = [];

const runVideos = new Map<string, string>();
/** Đường dẫn video của clip: có khi clip đã chạy (hiện là video mô phỏng, sau này là video thật trên R2). */
/**
 * Khung đại diện của một shot: khung cuối "-e" nếu có; chưa có thì lấy khung bạn đã cắt cho shot này
 * (ưu tiên khung đã xác nhận, rồi khung gần cuối shot nhất). Không có khung nào thì undefined.
 */
export const coverFrame = (frames: Frame[], shotId: string): Frame | undefined =>
  frames.find((f) => f.id === `${shotId}-e`)
  ?? frames.filter((f) => f.shot === shotId).sort((x, y) => Number(y.approved) - Number(x.approved) || y.t - x.t)[0];

/**
 * Ảnh xem trước của shot (chỉ để hiển thị, không lưu): khung đại diện nếu có; chưa cắt khung nào
 * mà clip đã có video thì lấy luôn hình tại cuối shot của video đó. Chưa có video thì undefined.
 */
export const previewFrame = (frames: Frame[], shotId: string): Frame | undefined => {
  const real = coverFrame(frames, shotId);
  if (real) return real;
  const sh = shots.find((s) => s.id === shotId);
  if (!sh || !videoOf(sh.clip)) return undefined;
  return { id: `${shotId}-auto`, shot: shotId, label: "Cuối shot", t: +Math.max(0, sh.end - 0.04).toFixed(2), source: "extracted", angle: sh.angle, sizeClass: sh.sizeClass, station: sh.station, approved: false };
};

export const videoOf = (clip: string): string | null => runVideos.get(clip) ?? null;
/** useEpisode gọi mỗi lần tính lại, để các trang Clip, Khung hình, Chuỗi nối đọc cùng một nguồn. */
export function syncRunData(list: Shot[], videos: Record<string, string>) {
  shots.splice(0, shots.length, ...list);
  runVideos.clear();
  for (const [k, v] of Object.entries(videos)) runVideos.set(k, v);
}
/** Mã clip từ mã shot hoặc khung, ví dụ T1C01S3-e thành T1C01 */
export const clipOfId = (id: string): string => /^(T\d+C\d+)/.exec(id)?.[1] ?? "";
