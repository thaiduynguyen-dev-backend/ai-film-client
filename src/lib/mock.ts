export const project = {
  name: "Reverse",
  ratio: "9:16",
  maxClip: 15,
  maxShot: 5,
  charLimit: 15000,
  charTarget: 14500,
  episode: "T1",
};

export type GateStatus = "done" | "active" | "todo" | "locked";

export const gates: { key: string; label: string; status: GateStatus; by: string; at: string; href: string }[] = [
  { key: "import", label: "Nhập kịch bản", status: "done", by: "Lan", at: "24/11 09:12", href: "/prepare/script" },
  { key: "confirm", label: "Chờ xác nhận", status: "done", by: "Lan", at: "24/11 09:40", href: "/prepare/script" },
  { key: "assets", label: "Tài sản", status: "done", by: "Minh", at: "24/11 11:05", href: "/prepare/assets" },
  { key: "images", label: "Duyệt ảnh", status: "active", by: "—", at: "5/9 ảnh đã duyệt", href: "/prepare/assets" },
  { key: "voice", label: "Giọng", status: "todo", by: "—", at: "2/3 giọng đã tạo", href: "/prepare/assets" },
  { key: "prompt", label: "Viết prompt", status: "locked", by: "—", at: "Chặn bởi: Duyệt ảnh", href: "/clip/edit" },
  { key: "run", label: "Chạy", status: "locked", by: "—", at: "", href: "/clip/edit" },
  { key: "feedback", label: "Feedback", status: "locked", by: "—", at: "", href: "/clip/confirm" },
  { key: "ledger", label: "Sổ chuẩn", status: "locked", by: "—", at: "", href: "/notes/ledger" },
  { key: "next", label: "Yêu cầu tập sau", status: "locked", by: "—", at: "", href: "/notes/ledger" },
];

export const confirmItems = [
  { id: 1, q: "Dante cầm cốc bằng tay nào khi bước vào phòng?", a: "Tay phải", done: true },
  { id: 2, q: "Cửa phòng ngủ mở vào trong hay ra ngoài?", a: "Mở vào trong", done: true },
  { id: 3, q: "Kết tập: ĐIỂM NỐI có cần thấy rõ tờ giấy trên bàn không?", a: "", done: false },
];

export type Asset = {
  id: string;
  type: "Nhân vật" | "Trang phục" | "Đạo cụ" | "Giấy tờ" | "Địa điểm";
  name: string;
  usedIn: string;
  ratio: string;
  status: "Chưa tạo" | "Đã duyệt" | "Cần tạo lại";
  versions: number;
  note?: string;
  /** Nguồn ảnh với ModelArk: ảnh do model tạo, asset:// đã cấp phép, hoặc tải lên trực tiếp (ảnh mặt người thật sẽ bị chặn) */
  src?: "model" | "asset" | "upload";
};

export const assets: Asset[] = [
  { id: "a1", type: "Nhân vật", name: "Dante", usedIn: "T1C01–T1C08", ratio: "9:16", status: "Đã duyệt", versions: 2, src: "model" },
  { id: "a2", type: "Nhân vật", name: "Elena", usedIn: "T1C01–T1C08", ratio: "9:16", status: "Đã duyệt", versions: 1, src: "model" },
  { id: "a3", type: "Nhân vật", name: "BacSiHart", usedIn: "T1C05–T1C08", ratio: "9:16", status: "Cần tạo lại", versions: 1, note: "Dấu hiệu duy nhất (kính gọng tròn) bị mất.", src: "upload" },
  { id: "a4", type: "Đạo cụ", name: "NhanCuoi", usedIn: "T1C02, T1C04", ratio: "1:1", status: "Đã duyệt", versions: 1 },
  { id: "a5", type: "Địa điểm", name: "PhongNguMaster", usedIn: "T1C01–T1C04", ratio: "9:16", status: "Đã duyệt", versions: 1 },
  { id: "a6", type: "Địa điểm", name: "PhongNguTrai", usedIn: "T1C01, T1C03", ratio: "9:16", status: "Đã duyệt", versions: 1 },
  { id: "a7", type: "Địa điểm", name: "PhongNguTren", usedIn: "T1C01", ratio: "9:16", status: "Chưa tạo", versions: 0 },
  { id: "a8", type: "Giấy tờ", name: "HoaDonVienPhi", usedIn: "T1C02", ratio: "1:1", status: "Chưa tạo", versions: 0 },
  { id: "a9", type: "Trang phục", name: "VayCuoiRach", usedIn: "T1C01", ratio: "9:16", status: "Chưa tạo", versions: 0 },
];

export const voices = [
  { name: "DanteVoice", who: "Dante", desc: "Low, controlled baritone, American English, flat cold tone.", state: "Đã tạo" },
  { name: "ElenaVoice", who: "Elena", desc: "Soft mezzo, trembling under pressure, American English.", state: "Đã tạo" },
  { name: "HartVoice", who: "BacSiHart", desc: "Calm older male voice, measured pace.", state: "Chưa tạo" },
];

export const fixedInfo: { group: string; items: [string, string][] }[] = [
  { group: "Dự án", items: [
    ["Tên phim", "Reverse"],
    ["Thị trường", "Châu Âu và châu Mỹ"],
    ["Thể loại và giọng điệu", "Drama báo thù, lạnh, kiềm chế"],
    ["Ngôn ngữ thoại", "Tiếng Anh Mỹ, tối đa ~12 từ mỗi lượt"],
    ["Tỉ lệ khung", "9:16"],
    ["Mức nhạy cảm", "NHE"],
  ] },
  { group: "Luật thế giới", items: [
    ["Mặc định", "Vật lý đời thực"],
    ["Điều không bao giờ xảy ra", "Không siêu nhiên, không phép thuật"],
  ] },
  { group: "Nhân vật Dante", items: [
    ["Gốc và nét mặt", "Da sáng, mắt xám, tóc đen ngắn"],
    ["Dấu hiệu duy nhất", "Sẹo nhỏ ở lông mày trái"],
    ["Trang phục", "Bộ 1: vest đen; Bộ 2: sơ mi trắng"],
  ] },
  { group: "Địa điểm PhongNgu", items: [
    ["Loại không gian", "Kín"],
    ["Ảnh", "PhongNguMaster, PhongNguTrai, PhongNguTren"],
    ["Lighting", "Soft warm lamp from the left, cool window light from the right."],
  ] },
  { group: "Quy ước", items: [
    ["Tên asset", "CamelCase không dấu, trùng tên file"],
    ["Luật @", "Chỉ trong REFERENCES"],
  ] },
  { group: "Từ các lần chạy thật", items: [
    ["Nhịp mục tiêu", "Shot trung bình ~2,5s; cú cắt mỗi ~10s"],
    ["Thời lượng thật", "Prompt 12s có thể ra 10s"],
  ] },
];

export type Check = { code: string; level: "ERROR" | "WARN"; msg: string; where: string };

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
};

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

const sizes: Record<string, number> = {
  Materials: 420, REFERENCES: 1400, "CAST RULES": 380, SCENE: 620, "SPATIAL LOCK": 2800,
  "START STATE": 560, CAMERA: 340, "HARD RULES": 1280, TIMELINE: 3900, SOUND: 760,
  "NEGATIVES + FINAL CHECK": 680, Lighting: 440,
};

function fill(n: number, s: string) {
  return s.repeat(Math.ceil(n / s.length)).slice(0, n);
}

function mkBlocks(scale: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of BLOCKS) out[k] = fill(Math.round(sizes[k] * scale), k + ": sample text for this block. ");
  out["REFERENCES"] =
    "1. Dante (character) - take face and outfit only.\n2. Elena (character) - take face and outfit only.\n3. NhanCuoi (prop) - take shape and metal.\n4. PhongNguMaster (location) - master view.\n5. PhongNguTrai (location) - left wall view.\n6. DanteVoice (audio).";
  out["Lighting"] = "Soft warm lamp from the left, cool window light from the right.";
  return out;
}

export const clips: Clip[] = [
  { id: "T1C01", scene: "T1-C1", dur: 15, shots: 5, refs: ["Dante", "Elena", "PhongNguMaster", "PhongNguTrai", "PhongNguTren"], audio: ["DanteVoice", "ElenaVoice"], risk: "Thấp", status: "Thành công", versions: 2, checks: [], blocks: mkBlocks(1) },
  {
    id: "T1C02", scene: "T1-C1", dur: 12, shots: 4, refs: ["Dante", "Elena", "NhanCuoi", "PhongNguMaster", "KhungCuoiT1C01"], audio: ["DanteVoice"], risk: "Cao", status: "Thành công", versions: 3, dependsOn: "T1C01",
    checks: [
      { code: "W03", level: "WARN", msg: "Từ khóa kiểm duyệt: \"forces\"", where: "TIMELINE · shot 3" },
      { code: "W10", level: "WARN", msg: "Hành động không có phản ứng", where: "TIMELINE · shot 2" },
    ],
    blocks: mkBlocks(1.02),
  },
  {
    id: "T1C03", scene: "T1-C1", dur: 14, shots: 5, refs: ["Dante", "Elena", "PhongNguMaster", "PhongNguTrai", "KhungCuoiT1C02"], audio: ["DanteVoice", "ElenaVoice"], risk: "Trung bình", status: "Nháp", versions: 1, dependsOn: "T1C02",
    checks: [
      { code: "ERROR", level: "ERROR", msg: "Shot 1 trùng trạm máy và lớp cỡ cảnh với khung cuối clip trước", where: "kiem_noi_clip · shot 1" },
      { code: "K08", level: "ERROR", msg: "Ảnh đính kèm không khớp ảnh dùng: thiếu PhongNguTren", where: "REFERENCES" },
      { code: "W06", level: "WARN", msg: "Thiếu dòng In frame", where: "SPATIAL LOCK · shot 4" },
    ],
    blocks: mkBlocks(1.07),
  },
  { id: "T1C04", scene: "T1-C2", dur: 10, shots: 3, refs: ["Dante", "NhanCuoi", "PhongNguMaster"], audio: ["DanteVoice"], risk: "Thấp", status: "Nháp", versions: 1, checks: [], blocks: mkBlocks(0.7) },
  {
    id: "T1C05", scene: "T1-C2", dur: 8, shots: 2, refs: ["Dante", "BacSiHart"], audio: [], risk: "Cao", status: "Bị chặn", versions: 2,
    checks: [{ code: "W03", level: "WARN", msg: "Từ khóa kiểm duyệt: \"oxygen\"", where: "SCENE" }],
    blocks: mkBlocks(0.55),
  },
];

export type Frame = {
  clip: string;
  confirmed: boolean;
  rows: { who: string; inFrame: "Trong" | "Ngoài"; left: string; right: string; pos: string; pose: string }[];
  unconfirmed?: string;
};

export const frames: Frame[] = [
  {
    clip: "T1C01", confirmed: true,
    rows: [
      { who: "Dante", inFrame: "Trong", left: "Trống", right: "Cầm cốc", pos: "(1.2, 0.4)", pose: "Đứng, nghiêng người về cửa" },
      { who: "Elena", inFrame: "Trong", left: "Nắm váy", right: "Trống", pos: "(−0.8, 1.0)", pose: "Quỳ một gối" },
    ],
  },
  {
    clip: "T1C02", confirmed: false, unconfirmed: "Chưa nhìn rõ tay của Elena ở khung cuối.",
    rows: [
      { who: "Dante", inFrame: "Trong", left: "Trống", right: "Cầm nhẫn", pos: "(0.9, 0.6)", pose: "Cúi người" },
      { who: "Elena", inFrame: "Trong", left: "?", right: "?", pos: "(−0.7, 1.1)", pose: "Đứng dậy" },
    ],
  },
];

export const ledger = [
  { ep: "T1", item: "Khung cuối T1C01", std: "Dante đứng trái cửa, tay phải cầm cốc", diff: false, known: "Rồi" },
  { ep: "T1", item: "Hiện diện BacSiHart", std: "NGOAI (đã rời phòng ở T1C04)", diff: false, known: "Rồi" },
  { ep: "T1", item: "Nhẫn cưới", std: "Nằm trên bàn, không còn trên tay Elena", diff: true, known: "Chưa" },
  { ep: "T1", item: "Chưa xác nhận tay trái Elena", std: "Chưa nhìn rõ ở khung cuối T1C02", diff: false, known: "Chưa" },
];

export const scriptRequest = [
  { n: 1, title: "Diễn biến tập N-1 theo video thật", state: "Nháp", body: "Dante vào phòng, Elena quỳ cạnh giường. Nhẫn rơi xuống sàn thay vì bị ném." },
  { n: 2, title: "Trạng thái cuối tập N-1", state: "Nháp", body: "Dante (1.2, 0.4) tay phải cầm cốc; Elena (−0.8, 1.0) quỳ một gối." },
  { n: 3, title: "Đã ổn", state: "Đã chốt", body: "Nối clip, vị trí, phản ứng, ảnh tham chiếu." },
  { n: 4, title: "Cần đẩy", state: "Nháp", body: "Cao trào đầu tập chưa đủ lực; câu treo cuối tập còn yếu." },
  { n: 5, title: "Yêu cầu riêng", state: "Nháp", body: "" },
  { n: 6, title: "Tham chiếu", state: "Đã chốt", body: "Tab Sổ chuẩn, Khung cuối thật T1." },
];

export const logRows = [
  { n: 1, ep: "T1", clip: "T1C01", result: "Thành công", err: "", fix: "", hyp: "Đã chạy được" },
  { n: 2, ep: "T1", clip: "T1C02", result: "Bị chặn", err: "Nội dung không phù hợp (v19)", fix: "Áp bản nhẹ cùng lúc", hyp: "Đang thử" },
  { n: 3, ep: "T1", clip: "T1C02", result: "Bị chặn", err: "Nội dung không phù hợp (v21b)", fix: "Bỏ ống oxy và dây truyền", hyp: "Đang thử" },
  { n: 4, ep: "T1", clip: "T1C02", result: "Thành công", err: "Prompt 12s ra video 10s", fix: "Ghi nhận lệch thời lượng", hyp: "Đã chạy được" },
];


const SIZES = ["Wide", "Medium", "Close-up", "Over-shoulder", "Insert"];
const NOTES = ["Elena quỳ cạnh giường", "Dante bước vào, đặt nhẫn", "Phản ứng của Elena", "Dante nghiêng người về cửa", "Nhẫn rơi xuống sàn"];

export function shotsOf(c: { dur: number; shots: number }) {
  const w = Array.from({ length: c.shots }, (_, i) => 1 + ((i * 7) % 5) / 5);
  const sum = w.reduce((a, b) => a + b, 0);
  let t = 0;
  return w.map((x, i) => {
    const len = (x / sum) * c.dur;
    const s = { n: i + 1, start: t, end: t + len, size: SIZES[i % SIZES.length], note: NOTES[i % NOTES.length] };
    t += len;
    return s;
  });
}
