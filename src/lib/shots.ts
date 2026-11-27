import { ARK_MODELS, costOf, tokensOf, type ModelId, type Resolution } from "./ark";

/* =====================================================================
   SHOT, KHUNG HÌNH, GÓI THAM CHIẾU, TÁC VỤ API (dữ liệu mock)
   - Một clip = một lần gọi API (nhiều shot nằm trong prompt).
   - API chỉ trả video của cả clip, nên khung cuối từng shot được CẮT từ video
     tại mốc kết thúc shot (mốc nằm sẵn trong timeline của prompt).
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

type Draft = Omit<Shot, "id" | "clip" | "n" | "start" | "end"> & { dur: number };

function mk(clip: string, drafts: Draft[]): Shot[] {
  let t = 0;
  return drafts.map((d, i) => {
    const { dur, ...rest } = d;
    const sh: Shot = { ...rest, id: `${clip}S${i + 1}`, clip, n: i + 1, start: +t.toFixed(2), end: +(t + dur).toFixed(2) };
    t += dur;
    return sh;
  });
}
const c = (who: string, screen: Screen, lh: string, rh: string, pose: string): CharState => ({ who, screen, lh, rh, pose });

export const shots: Shot[] = [
  ...mk("T1C01", [
    { dur: 2.6, size: "Wide", sizeClass: "wide", station: "PhongNguMaster", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Elena quỳ cạnh giường, váy cưới rách.", chars: [c("Elena", "L", "Nắm váy", "Trống", "Quỳ cạnh giường")] },
    { dur: 2.8, size: "Medium", sizeClass: "medium", station: "PhongNguCua", angle: "Ngang tầm mắt", move: "Đẩy vào", action: "Dante bước vào phòng.", dialog: { who: "Dante", text: "You signed it. It is done." }, chars: [c("Dante", "R", "Trống", "Cầm cốc", "Bước vào"), c("Elena", "L", "Nắm váy", "Trống", "Quỳ")] },
    { dur: 2.8, size: "Close-up", sizeClass: "close", station: "PhongNguTrai", angle: "Thấp", move: "Tĩnh", action: "Dante đặt nhẫn lên bàn.", chars: [c("Dante", "C", "Trống", "Cầm nhẫn", "Cúi người")] },
    { dur: 3.4, size: "Qua vai", sizeClass: "medium", station: "PhongNguPhai", angle: "Ngang tầm mắt", move: "Cầm tay", action: "Elena ngẩng lên, nước mắt chảy.", dialog: { who: "Elena", text: "Then why are you here?" }, chars: [c("Elena", "C", "Nắm váy", "Trống", "Ngẩng lên"), c("Dante", "R", "Trống", "Trống", "Đứng")] },
    { dur: 3.4, size: "Wide", sizeClass: "wide", station: "PhongNguMaster", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Đuôi tham chiếu: cả hai trong khung.", chars: [c("Dante", "R", "Trống", "Trống", "Đứng, nghiêng về cửa"), c("Elena", "L", "Nắm váy", "Trống", "Quỳ một gối")] },
  ]),
  ...mk("T1C02", [
    { dur: 2.4, size: "Close-up", sizeClass: "close", station: "PhongNguTrai", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Elena nhìn nhẫn trên bàn.", chars: [c("Elena", "C", "Nắm váy", "Trống", "Nhìn xuống")] },
    { dur: 3.2, size: "Medium", sizeClass: "medium", station: "PhongNguCua", angle: "Ngang tầm mắt", move: "Đẩy vào", action: "Dante cúi người, cầm lại nhẫn.", dialog: { who: "Dante", text: "Sign. Then it ends." }, chars: [c("Dante", "R", "Trống", "Cầm nhẫn", "Cúi người"), c("Elena", "L", "Nắm váy", "Trống", "Quỳ")] },
    { dur: 3.4, size: "Insert", sizeClass: "insert", station: "PhongNguBan", angle: "Cao", move: "Tĩnh", action: "Nhẫn rơi xuống sàn.", chars: [] },
    { dur: 3.0, size: "Wide", sizeClass: "wide", station: "PhongNguMaster", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Elena đứng dậy, Dante giữ nhẫn.", chars: [c("Dante", "R", "Trống", "Cầm nhẫn", "Cúi người"), c("Elena", "L", "?", "?", "Đứng dậy")] },
  ]),
  ...mk("T1C03", [
    { dur: 2.2, size: "Wide", sizeClass: "wide", station: "PhongNguMaster", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Cả hai đối diện nhau.", chars: [c("Dante", "R", "Trống", "Cầm nhẫn", "Đứng"), c("Elena", "L", "Trống", "Trống", "Đứng")] },
    { dur: 3.0, size: "Close-up", sizeClass: "close", station: "PhongNguTrai", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Elena nhìn thẳng Dante.", dialog: { who: "Elena", text: "Keep it. I am done." }, chars: [c("Elena", "C", "Trống", "Trống", "Ngẩng cao")] },
    { dur: 2.8, size: "Medium", sizeClass: "medium", station: "PhongNguPhai", angle: "Ngang tầm mắt", move: "Cầm tay", action: "Dante quay đi.", startScreen: { Dante: "L" }, chars: [c("Dante", "L", "Trống", "Cầm nhẫn", "Quay đi")] },
    { dur: 3.0, size: "Qua vai", sizeClass: "medium", station: "PhongNguCua", angle: "Ngang tầm mắt", move: "Đẩy vào", action: "Elena theo dõi Dante ra cửa.", chars: [c("Elena", "L", "Trống", "Trống", "Đứng"), c("Dante", "R", "Trống", "Cầm nhẫn", "Ra cửa")] },
    { dur: 3.0, size: "Wide", sizeClass: "wide", station: "PhongNguTren", angle: "Cao", move: "Tĩnh", action: "Phòng còn một mình Elena.", chars: [c("Elena", "C", "Trống", "Trống", "Đứng")] },
  ]),
  ...mk("T1C04", [
    { dur: 3.2, size: "Medium", sizeClass: "medium", station: "PhongNguMaster", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Dante mở cửa.", chars: [c("Dante", "R", "Trống", "Cầm nhẫn", "Đứng ở cửa")] },
    { dur: 3.4, size: "Close-up", sizeClass: "close", station: "PhongNguTrai", angle: "Thấp", move: "Đẩy vào", action: "Nhẫn trong tay Dante.", chars: [c("Dante", "C", "Trống", "Cầm nhẫn", "Nhìn nhẫn")] },
    { dur: 3.4, size: "Wide", sizeClass: "wide", station: "PhongNguCua", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Dante rời phòng.", chars: [c("Dante", "R", "Trống", "Trống", "Ra khỏi khung")] },
  ]),
  ...mk("T1C05", [
    { dur: 4, size: "Close-up", sizeClass: "close", station: "PhongNguTrai", angle: "Ngang tầm mắt", move: "Tĩnh", action: "BacSiHart bước vào, nhìn Dante.", chars: [c("BacSiHart", "C", "Trống", "Trống", "Đứng")] },
    { dur: 4, size: "Wide", sizeClass: "wide", station: "PhongNguMaster", angle: "Ngang tầm mắt", move: "Tĩnh", action: "Hai người đối diện nhau.", chars: [c("Dante", "R", "Trống", "Trống", "Đứng"), c("BacSiHart", "L", "Trống", "Trống", "Đứng")] },
  ]),
];

export type FrameSource = "extracted" | "api-last" | "upload" | "ai-angle";
export const FRAME_SOURCE_LABEL: Record<FrameSource, string> = {
  extracted: "Cắt từ video", "api-last": "API last_frame", upload: "Tải lên", "ai-angle": "Góc phụ (AI)",
};

export type Frame = {
  id: string; shot: string; label: string; t: number; source: FrameSource;
  angle: string; sizeClass: SizeClass; station: string; approved: boolean;
};

const HAS_VIDEO = new Set(["T1C01", "T1C02"]); // clip đã có video

/** Đường dẫn video của clip (mock: tệp thật trong public/mock). Bản thật lấy từ R2 qua link ký sẵn. */
export const videoOf = (clip: string): string | null => (HAS_VIDEO.has(clip) ? `/mock/${clip}.mp4` : null);
/** Mã clip từ mã shot hoặc khung, ví dụ T1C01S3-e thành T1C01 */
export const clipOfId = (id: string): string => /^(T\d+C\d+)/.exec(id)?.[1] ?? ""; 
const APPROVED_UPTO: Record<string, number> = { T1C01: 99, T1C02: 3 }; // T1C02: shot 4 chưa xác nhận

function framesOf(sh: Shot, last: boolean): Frame[] {
  const ok = sh.n <= (APPROVED_UPTO[sh.clip] ?? 0);
  const base = { shot: sh.id, angle: sh.angle, sizeClass: sh.sizeClass, station: sh.station };
  const out: Frame[] = [
    { ...base, id: `${sh.id}-e`, label: "Khung cuối shot", t: +(sh.end - 0.04).toFixed(2), source: last ? "api-last" : "extracted", approved: ok },
    { ...base, id: `${sh.id}-m6`, label: "Trước cuối 0,6s", t: +(sh.end - 0.6).toFixed(2), source: "extracted", approved: false },
    { ...base, id: `${sh.id}-m12`, label: "Trước cuối 1,2s", t: +(sh.end - 1.2).toFixed(2), source: "extracted", approved: false },
  ];
  if (sh.chars.length > 0 && sh.sizeClass !== "close") {
    out.push({
      id: `${sh.id}-ai1`, shot: sh.id, label: "Góc đối diện", t: +(sh.end - 0.04).toFixed(2), source: "ai-angle",
      angle: "Đối diện", sizeClass: sh.sizeClass === "wide" ? "medium" : "wide", station: sh.station, approved: false,
    });
  }
  return out;
}

export const initialFrames: Frame[] = (() => {
  const out: Frame[] = [];
  for (const sh of shots) {
    if (!HAS_VIDEO.has(sh.clip)) continue;
    const total = shots.filter((x) => x.clip === sh.clip).length;
    out.push(...framesOf(sh, sh.n === total));
  }
  return out;
})();

/** Gói reference đính kèm cho từng clip: danh sách id khung (thứ tự = thứ tự đính kèm). */
export const initialPacks: Record<string, string[]> = {
  T1C02: ["T1C01S5-e", "T1C01S3-e"],
  T1C03: ["T1C02S4-e", "T1C02S2-e"],
};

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

const T = (
  id: string, clip: string, version: number, modelId: ModelId, status: TaskStatus, submitted: string, dur: number,
  extra: Partial<Task> = {},
): Task => {
  const res: Resolution = extra.res ?? "720p";
  const tokens = tokensOf(dur, res, "9:16");
  const billed = status === "succeeded" || status === "running" || status === "queued";
  return {
    id, clip, version, model: ARK_MODELS[modelId].label, modelId, res, status, submitted, dur, tokens,
    progress: status === "running" ? 62 : status === "queued" ? 0 : 100,
    cost: billed ? costOf(modelId, res, "9:16", dur) : 0,
    ...extra,
  };
};

export const initialTasks: Task[] = [
  T("cgt-20261125-8d01", "T1C03", 1, "2.5", "succeeded", "11:18", 14, { res: "480p", draft: true, expiresInH: 23 }),
  T("cgt-20261125-7f3a", "T1C04", 1, "2.5", "running", "11:42", 10),
  T("cgt-20261125-7f3b", "T1C05", 2, "2.5", "queued", "11:44", 8),
  T("cgt-20261125-6c21", "T1C02", 3, "2.5", "succeeded", "10:58", 12, { expiresInH: 22 }),
  T("cgt-20261125-6c20", "T1C02", 2, "2.5", "failed", "10:31", 12, { errorCode: "OutputVideoSensitiveContentDetected" }),
  T("cgt-20261125-5a09", "T1C05", 1, "2.5", "failed", "10:12", 8, { errorCode: "OutputVideoSensitiveContentDetected" }),
  T("cgt-20261125-4b77", "T1C01", 2, "2.5", "succeeded", "09:20", 15, { expiresInH: 20 }),
  T("cgt-20261124-3d14", "T1C01", 1, "2.5", "succeeded", "hôm qua 16:05", 15, { urlExpired: true }),
  T("cgt-20261124-2e90", "T1C03", 1, "2.5-flash", "cancelled", "hôm qua 15:40", 14),
];
