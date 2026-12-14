/* =====================================================================
   BYTEPLUS MODELARK (SEEDANCE): thông số theo tài liệu chính thức.
   Nguồn (kiểm ngày 27/11/2026):
   - docs.byteplus.com/docs/en/modelark/create-video-generation-task-api
   - docs.byteplus.com/docs/en/modelark/get-video-generation-task-api
   - docs.byteplus.com/docs/en/modelark/model-pricing
   - docs.byteplus.com/docs/en/modelark/error-codes
   Chỗ chưa xác nhận được ghi rõ bằng UNVERIFIED để dễ rà lại.
   ===================================================================== */

export type ModelId = "2.5" | "2.5-flash" | "2.0" | "2.0-fast" | "2.0-mini" | "1.0-pro" | "1.0-fast";
export type Resolution = "480p" | "720p" | "1080p";

export type ArkModel = {
  key: ModelId;
  label: string;
  short: string;
  apiId: string;
  note: string;
  resolutions: Resolution[];
  /** USD cho mỗi 1 triệu token, đầu vào không có video */
  price: Partial<Record<Resolution, number>>;
  dur: [number, number];
  maxImages: number;
  maxVideos: number;
  maxAudio: number;
  /** Cho phép chỉ gửi audio, không có ảnh hoặc video */
  audioOnly: boolean;
};

export const ARK_MODELS: Record<ModelId, ArkModel> = {
  "2.5": {
    key: "2.5", label: "Seedance 2.5", short: "2.5", apiId: "dreamina-seedance-2-5-260628", note: "Mặc định, chất lượng cao nhất",
    resolutions: ["480p", "720p", "1080p"], price: { "480p": 10.7, "720p": 10.7, "1080p": 11.7 },
    dur: [4, 30], maxImages: 30, maxVideos: 10, maxAudio: 10, audioOnly: true,
  },
  "2.5-flash": {
    key: "2.5-flash", label: "Seedance 2.5 Flash", short: "Flash", apiId: "dreamina-seedance-2-5-flash-261115", note: "Thử nhanh, rẻ hơn, không có 1080p",
    resolutions: ["480p", "720p"], price: { "480p": 7, "720p": 7 },
    dur: [4, 30], maxImages: 10, maxVideos: 5, maxAudio: 5, audioOnly: true,
  },
  "2.0": {
    key: "2.0", label: "Seedance 2.0", short: "2.0", apiId: "dreamina-seedance-2-0-260128", note: "Bản cũ, rẻ hơn, tối đa 15 giây",
    resolutions: ["480p", "720p", "1080p"], price: { "480p": 7, "720p": 7, "1080p": 7.7 },
    dur: [4, 15], maxImages: 9, maxVideos: 3, maxAudio: 3, audioOnly: false,
  },
  // UNVERIFIED: giá 2.0 Fast lấy từ bảng giá BytePlus qua bài viết bên thứ ba, 2.0 Mini chỉ có nguồn bên thứ ba, các thông số khác chưa đối chiếu tài liệu
  "2.0-fast": {
    key: "2.0-fast", label: "Seedance 2.0 Fast", short: "2.0 Fast", apiId: "dreamina-seedance-2-0-fast-260128", note: "Bản 2.0 nhanh, rẻ hơn, tối đa 720p (giá và giới hạn chưa đối chiếu)",
    resolutions: ["480p", "720p"], price: { "480p": 5.6, "720p": 5.6 },
    dur: [4, 15], maxImages: 9, maxVideos: 3, maxAudio: 3, audioOnly: false,
  },
  "2.0-mini": {
    key: "2.0-mini", label: "Seedance 2.0 Mini", short: "2.0 Mini", apiId: "dreamina-seedance-2-0-mini-260615", note: "Bản 2.0 nhỏ, rẻ nhất, tối đa 720p (giá và giới hạn chưa đối chiếu)",
    resolutions: ["480p", "720p"], price: { "480p": 1.75, "720p": 1.75 },
    dur: [4, 15], maxImages: 9, maxVideos: 3, maxAudio: 3, audioOnly: false,
  },
  // UNVERIFIED: chưa có giá và thông số đối chiếu. Giá 0 nghĩa là chưa rõ, tiền sẽ hiện 0.
  "1.0-pro": {
    key: "1.0-pro", label: "Seedance 1.0 Pro", short: "1.0 Pro", apiId: "seedance-1-0-pro-250528", note: "Đời cũ, chỉ ảnh khung đầu và cuối, không audio, chưa rõ giá",
    resolutions: ["480p", "720p", "1080p"], price: {},
    dur: [2, 12], maxImages: 2, maxVideos: 0, maxAudio: 0, audioOnly: false,
  },
  "1.0-fast": {
    key: "1.0-fast", label: "Seedance 1.0 Pro Fast", short: "1.0 Fast", apiId: "seedance-1-0-pro-fast-251015", note: "Đời cũ bản nhanh, chỉ ảnh khung đầu và cuối, không audio, chưa rõ giá",
    resolutions: ["480p", "720p", "1080p"], price: {},
    dur: [2, 12], maxImages: 2, maxVideos: 0, maxAudio: 0, audioOnly: false,
  },
};

export const MODEL_LIST = Object.values(ARK_MODELS);
export const modelByLabel = (label: string): ModelId => MODEL_LIST.find((m) => m.label === label)?.key ?? "2.5";

/** Chế độ đầu vào. Các chế độ của API loại trừ nhau, không trộn trong một request. Mặc định là Omni reference. */
export type Mode = "omni" | "first" | "first_last" | "text";
export const MODES: { value: Mode; label: string; sub: string }[] = [
  { value: "omni", label: "Omni reference", sub: "Nhiều ảnh và audio tham chiếu (mặc định)" },
  { value: "first", label: "Khung đầu", sub: "Ảnh tham chiếu đầu tiên làm khung mở đầu" },
  { value: "first_last", label: "Khung đầu và cuối", sub: "Hai ảnh đầu tiên làm khung mở đầu và kết thúc" },
  { value: "text", label: "Chỉ có chữ", sub: "Không đính kèm ảnh hay audio" },
];

export const RATIOS = ["adaptive", "9:16", "16:9", "1:1", "4:3", "3:4", "21:9"] as const;
export type Ratio = (typeof RATIOS)[number];
export const RATIO_LABEL: Record<Ratio, string> = { adaptive: "Tự động", "9:16": "9:16", "16:9": "16:9", "1:1": "1:1", "4:3": "4:3", "3:4": "3:4", "21:9": "21:9" };

/** duration = -1: model tự chọn độ dài ("smart time"). */
export const DURATION_AUTO = -1;

/** Cạnh rộng và cao (px) của video đầu ra. Ước tính từ độ phân giải và tỉ lệ. 720p và 480p 16:9 đã khớp thực tế; các tỉ lệ khác chưa đối chiếu (UNVERIFIED). */
export function dims(res: Resolution, ratio: string): { w: number; h: number } {
  const short = res === "480p" ? 480 : res === "720p" ? 720 : 1080;
  const [a, b] = ratio.split(":").map(Number);
  const r = a && b ? a / b : 9 / 16;
  // Video luôn có cạnh chẵn: 480p 16:9 thật là 854x480 (đã đối chiếu với video do BytePlus tạo)
  const even = (x: number) => Math.round(x / 2) * 2;
  return r < 1 ? { w: short, h: even(short / r) } : { w: even(short * r), h: short };
}

const FPS = 24;
/** token = thời lượng × rộng × cao × fps / 1024 (công thức của BytePlus, đầu vào không có video) */
export function tokensOf(dur: number, res: Resolution, ratio: string): number {
  const { w, h } = dims(res, ratio);
  return Math.round((dur * w * h * FPS) / 1024);
}

export function costOf(model: ModelId, res: Resolution, ratio: string, dur: number): number {
  const p = ARK_MODELS[model].price[res] ?? 0;
  return (tokensOf(dur, res, ratio) * p) / 1_000_000;
}

/** Số tiền từ số token thật mà API trả về (usage.completion_tokens) */
export const costFromTokens = (model: ModelId, res: Resolution, tokens: number) => (tokens * (ARK_MODELS[model].price[res] ?? 0)) / 1_000_000;

export const usd = (n: number) => `$${n.toFixed(2).replace(".", ",")}`;

/* ---------- Giới hạn tài khoản ---------- */
export const ACCOUNT_LIMITS = {
  individual: { label: "Cá nhân", concurrency: 3, rpm: 180 },
  enterprise: { label: "Doanh nghiệp", concurrency: 10, rpm: 600 },
} as const;

/** Khuyến nghị của BytePlus, không phải giới hạn cứng: tối đa 1.000 từ tiếng Anh. */
export const PROMPT_WORDS_RECOMMENDED = 1000;
export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Kết quả video và khung cuối chỉ tải được trong 24 giờ; task ID sống 7 ngày. */
export const RESULT_URL_HOURS = 24;
export const TASK_ID_DAYS = 7;

/* ---------- Mã lỗi: nhóm và cách xử lý ---------- */
export type ErrKind = "moderation" | "privacy" | "copyright" | "param" | "rate" | "auth" | "server";
export const ARK_ERRORS: Record<string, { kind: ErrKind; label: string; hint: string }> = {
  SensitiveContentDetected: { kind: "moderation", label: "Nội dung nhạy cảm", hint: "Áp bản nhẹ cùng lúc: thoại, hành động, hình ảnh, từ ngữ." },
  InputTextSensitiveContentDetected: { kind: "moderation", label: "Prompt bị chặn kiểm duyệt", hint: "Làm nhẹ thoại và từ ngữ trong prompt." },
  InputImageSensitiveContentDetected: { kind: "moderation", label: "Ảnh tham chiếu bị chặn", hint: "Thay ảnh tham chiếu bị chặn." },
  InputAudioSensitiveContentDetected: { kind: "moderation", label: "Audio tham chiếu bị chặn", hint: "Thay audio tham chiếu." },
  OutputVideoSensitiveContentDetected: { kind: "moderation", label: "Video đầu ra bị chặn kiểm duyệt", hint: "Áp bản nhẹ cùng lúc: thoại, hành động, hình ảnh, từ ngữ." },
  OutputAudioSensitiveContentDetected: { kind: "moderation", label: "Âm thanh đầu ra bị chặn", hint: "Làm nhẹ thoại hoặc tắt generate_audio." },
  "InputImageSensitiveContentDetected.PrivacyInformation": { kind: "privacy", label: "Ảnh có mặt người thật", hint: "Dùng ảnh do model tạo, nhân vật số có sẵn hoặc asset:// đã được cấp phép." },
  "InputVideoSensitiveContentDetected.PrivacyInformation": { kind: "privacy", label: "Video có mặt người thật", hint: "Dùng video do model tạo hoặc asset:// đã được cấp phép." },
  "InputImageSensitiveContentDetected.PolicyViolation": { kind: "copyright", label: "Ảnh vi phạm bản quyền", hint: "Thay ảnh tham chiếu." },
  "InvalidParameter.TaskTypeConstraint": { kind: "param", label: "Tham số không khớp loại tác vụ", hint: "Kiểm tra ratio và duration theo loại tác vụ." },
  "InvalidParameter.TaskTypeMismatch": { kind: "param", label: "Loại tác vụ khai báo khác loại model nhận diện", hint: "Đổi omni_reference_task_type về auto." },
  InvalidParameter: { kind: "param", label: "Tham số không hợp lệ", hint: "Xem lại thông số trong khung soạn." },
  QuotaExceeded: { kind: "rate", label: "Quá số tác vụ đang xếp hàng", hint: "Chờ bớt tác vụ rồi gửi lại." },
  RateLimitExceeded: { kind: "rate", label: "Vượt giới hạn yêu cầu", hint: "Giảm số lần gửi cùng lúc." },
  AuthenticationError: { kind: "auth", label: "API key không hợp lệ", hint: "Kiểm tra khóa trong biến môi trường máy chủ." },
  AccountOverdueError: { kind: "auth", label: "Tài khoản nợ cước", hint: "Nạp tiền trong console BytePlus." },
  InternalServiceError: { kind: "server", label: "Lỗi phía BytePlus", hint: "Gửi lại sau ít phút." },
};

export const errInfo = (code: string) => ARK_ERRORS[code] ?? { kind: "server" as ErrKind, label: code, hint: "" };
/** Theo tài liệu, tác vụ bị kiểm duyệt chặn không bị tính phí. */
export const isBilledError = () => false;
