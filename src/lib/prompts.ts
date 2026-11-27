/* =====================================================================
   PROMPT: sinh từ dữ liệu shot, lưu theo phiên bản, so sánh.
   Theo skill dựng phim: prompt thật chỉ có ở cấp CLIP (12 khối). "Prompt của một shot"
   là các đoạn tương ứng trong SPATIAL LOCK, TIMELINE và SOUND.
   ===================================================================== */
import { BLOCKS, clips } from "./mock";
import { shots as allShots, type Shot } from "./shots";

export const PROMPT_LIMIT = 15000;
export const PROMPT_TARGET = 14500;

/* ---------- Từ điển VN → EN (prompt gửi Dreamnia/BytePlus bằng tiếng Anh) ---------- */
const ACTION_EN: Record<string, string> = {
  "Elena quỳ cạnh giường, váy cưới rách.": "Elena kneels beside the bed in a torn wedding dress.",
  "Dante bước vào phòng.": "Dante walks into the room.",
  "Dante đặt nhẫn lên bàn.": "Dante sets the ring on the table.",
  "Elena ngẩng lên, nước mắt chảy.": "Elena looks up, tears running down her face.",
  "Đuôi tham chiếu: cả hai trong khung.": "Reference tail: both people fully in frame, held steady, nothing happens.",
  "Elena nhìn nhẫn trên bàn.": "Elena stares at the ring on the table.",
  "Nhẫn rơi xuống sàn.": "The ring drops to the floor.",
  "Elena đứng dậy, Dante giữ nhẫn.": "Elena rises to her feet while Dante keeps the ring.",
  "Cả hai đối diện nhau.": "The two face each other across the room.",
  "Elena nhìn thẳng Dante.": "Elena looks straight at Dante.",
  "Dante quay đi.": "Dante turns away.",
  "Elena theo dõi Dante ra cửa.": "Elena watches Dante walk to the door.",
  "Phòng còn một mình Elena.": "Elena is alone in the room.",
  "Dante mở cửa.": "Dante opens the door.",
  "Nhẫn trong tay Dante.": "The ring rests in Dante's hand.",
  "Dante rời phòng.": "Dante leaves the room.",
  "BacSiHart bước vào, nhìn Dante.": "Doctor Hart walks in and looks at Dante.",
  "Hai người đối diện nhau.": "The two stand facing each other.",
};
const HAND_EN: Record<string, string> = {
  "Trống": "empty", "Nắm váy": "gripping the dress hem", "Cầm cốc": "holding a cup", "Cầm nhẫn": "holding the ring", "?": "not visible",
};
const POSE_EN: Record<string, string> = {
  "Quỳ cạnh giường": "kneeling beside the bed", "Quỳ": "kneeling", "Bước vào": "walking in", "Cúi người": "leaning forward",
  "Ngẩng lên": "looking up", "Đứng": "standing", "Đứng, nghiêng về cửa": "standing, angled toward the door",
  "Quỳ một gối": "kneeling on one knee", "Nhìn xuống": "looking down", "Đứng dậy": "rising to stand", "Ngẩng cao": "head held high",
  "Quay đi": "turning away", "Ra cửa": "walking to the door", "Đứng ở cửa": "standing at the door", "Nhìn nhẫn": "looking at the ring",
  "Ra khỏi khung": "leaving the frame",
};
const ANGLE_EN: Record<string, string> = { "Ngang tầm mắt": "eye level", "Thấp": "low angle", "Cao": "high angle" };
const MOVE_EN: Record<string, string> = { "Tĩnh": "static", "Đẩy vào": "slow push-in", "Cầm tay": "handheld" };
const SIZE_EN: Record<string, string> = { "Qua vai": "Over-the-shoulder" };
const SIDE_EN = { L: "screen-left", C: "screen-center", R: "screen-right" } as const;

/* ---------- Biến thể nội dung giữa các phiên bản ---------- */
export type Style = {
  /** thoại ở S2 của T1C02 */
  dialog?: "threat" | "deadline" | "light";
  verb?: "forces" | "coldly presses";
  /** end state viết kiểu "đứng yên" (lỗi) hay "đang chuyển động" (đúng luật) */
  staticEnd?: boolean;
  negatives?: "min" | "full";
  medical?: "oxygen" | "monitor";
};

const DIALOG_LINES: Record<NonNullable<Style["dialog"]>, string> = {
  threat: "Sign it, or I will end your life.",
  deadline: "Pay the hospital bill by midnight, or I end this.",
  light: "Sign. Then it ends.",
};

function en(s: Shot, st: Style): { action: string; dialog?: string } {
  let action = ACTION_EN[s.action] ?? s.action;
  if (s.id === "T1C02S2") action = `Dante leans in and ${st.verb ?? "coldly presses"} the ring toward Elena.`;
  if (s.clip === "T1C05" && s.n === 1) action = st.medical === "oxygen"
    ? "Doctor Hart walks in beside a patient on an oxygen tube and IV line, and looks at Dante."
    : "Doctor Hart walks in beside a patient resting peacefully, and looks at Dante.";
  let dialog = s.dialog?.text;
  if (s.id === "T1C02S2") dialog = DIALOG_LINES[st.dialog ?? "light"];
  return { action, dialog };
}

const charLine = (s: Shot) =>
  s.chars.length === 0
    ? "no people in frame, only the object"
    : s.chars.map((c) => `${c.who} (${SIDE_EN[c.screen]}), LEFT hand ${HAND_EN[c.lh] ?? c.lh}, RIGHT hand ${HAND_EN[c.rh] ?? c.rh}, ${POSE_EN[c.pose] ?? c.pose}`).join("; ");

const sz = (s: Shot) => SIZE_EN[s.size] ?? s.size;
const t1 = (n: number) => n.toFixed(1);

/** Đoạn prompt thuộc về MỘT shot (dùng cho view "Theo shot") */
export function shotFragments(s: Shot, st: Style = {}) {
  const e = en(s, st);
  const spatial = `S${s.n} | ${sz(s)} | ${ANGLE_EN[s.angle] ?? s.angle} | location image: ${s.station} | In frame: ${charLine(s)}.`;
  const endTxt = st.staticEnd ? "everyone holds still" : "still in motion";
  const timeline =
    `[${t1(s.start)}-${t1(s.end)}s] ${sz(s)} shot, ${ANGLE_EN[s.angle] ?? s.angle}, ${MOVE_EN[s.move] ?? s.move}. ${e.action}` +
    (e.dialog ? ` ${s.dialog!.who} speaks over the action: {${e.dialog}}` : "") +
    ` End state${st.staticEnd ? "" : " (in motion)"}: ${s.chars.length ? s.chars.map((c) => `${c.who} ${POSE_EN[c.pose] ?? c.pose}`).join(", ") : "the object comes to rest"}, ${endTxt}.`;
  const sound = e.dialog ? `${t1(s.start + 0.3)}s: ${s.dialog!.who}: {${e.dialog}}` : `${t1(s.start)}s: soft room tone, ${s.move === "Tĩnh" ? "cloth rustle" : "footsteps on wood"}`;
  return { spatial, timeline, sound, text: `${spatial}\n${timeline}\n${sound}` };
}

/** Sinh đủ 12 khối cho một clip */
export function composeBlocks(clipId: string, st: Style = {}): Record<string, string> {
  const clip = clips.find((c) => c.id === clipId)!;
  const list = allShots.filter((s) => s.clip === clipId);
  const cuts = list.slice(0, -1).map((s) => t1(s.end)).join("s, ") + "s";
  const people = Array.from(new Set(list.flatMap((s) => s.chars.map((c) => c.who))));

  const opener = clip.dependsOn
    ? `Continuing the previous clip, in a new camera angle: it opens on a different station from the last frame. ${clip.dur} seconds, 9:16, ${list.length} shots, cuts at ${cuts}, real-time speed, normal playback speed.`
    : `${clip.dur} seconds, 9:16, ${list.length} shots, cuts at ${cuts}, real-time speed, normal playback speed.`;

  let n = 0;
  const refs = [
    ...clip.refs.map((r) => {
      n++;
      if (r.startsWith("KhungCuoi")) return `${n}. ${r}: previous clip's last frame, use only to locate people and objects, never as a still image.`;
      if (r.startsWith("PhongNgu")) return `${n}. ${r}: location image, use as the viewpoint of the shots that name it.`;
      return `${n}. ${r}: take identity and outfit only.`;
    }),
    ...clip.audio.map((a) => `${++n}. ${a}: voice reference.`),
  ].join("\n");

  const neg = st.negatives === "min"
    ? "no text, no logo, no subtitles, no music"
    : "no violence, no harm, no threats to physical safety, no text, no logo, no subtitles, no music, no watermark";

  const sound = [
    ...list.map((s) => shotFragments(s, st).sound),
    st.medical === "oxygen" && clipId === "T1C05" ? "0.0s: oxygen concentrator hiss, steady" : st.medical === "monitor" ? "0.0s: patient monitor, soft steady beep" : "",
  ].filter(Boolean).join("\n");

  return {
    Materials: "Materials: matte plaster walls, worn cotton, brushed brass. Real fabric weight, visible weave, no plastic sheen, no waxy skin.",
    REFERENCES: refs,
    "CAST RULES": `Exactly ${people.length} ${people.length === 1 ? "person appears" : "people appear"} in this clip.\n` +
      people.map((p) => `${p} is the only person ${p === "Dante" ? "with a small scar over the left eyebrow" : p === "Elena" ? "in a torn white wedding dress" : "in a dark coat with round glasses"}.`).join("\n"),
    SCENE: `A closed bedroom, ${clip.scene}. Walls named by object: the bed wall, the window wall, the door wall. Warm lamp light, no ceiling visible in open shots.`,
    "SPATIAL LOCK": opener + "\n" + list.map((s) => shotFragments(s, st).spatial).join("\n"),
    "START STATE": list[0].chars.length
      ? list[0].chars.map((c) => `${c.who}: ${SIDE_EN[c.screen]}, mid-action, ${POSE_EN[c.pose] ?? c.pose}, LEFT hand ${HAND_EN[c.lh] ?? c.lh}, RIGHT hand ${HAND_EN[c.rh] ?? c.rh}.`).join("\n")
      : "No one in frame at the start.",
    CAMERA: `One camera movement per block. Camera follows the shot list exactly: ${list.map((s) => `${sz(s)} ${MOVE_EN[s.move] ?? s.move}`).join(", ")}.`,
    "HARD RULES":
      "1. Real-time speed, no slow motion, no time-lapse.\n2. Never show a reference image as a still frame.\n3. Every block ends in motion, never in a freeze.\n4. Nothing appears without a source: previous last frame, an action that brings it in, or the location image.\n5. Left and right follow the person's body, not the screen.",
    TIMELINE: list.map((s) => shotFragments(s, st).timeline).join("\n"),
    SOUND: "No music.\n" + sound,
    "NEGATIVES + FINAL CHECK": `${neg}. Final check: ${list.length} shots, ${list.length - 1} cuts, people count matches CAST RULES.`,
    Lighting: "Soft warm lamp from the left, cool window light from the right.",
  };
}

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

type Spec = Omit<PromptVersion, "id" | "clip" | "blocks" | "changed"> & { style: Style };

const SPECS: Record<string, Spec[]> = {
  T1C01: [
    { v: 1, createdAt: "24/11 16:02", author: "Lan", note: "Bản đầu theo kịch bản T1.", symptom: "Khoảng dừng giữa hai hành động", checks: { errors: 0, warns: 3 }, taskId: "cgt-20261124-3d14", outcome: "Lỗi hình ảnh", active: false, style: { staticEnd: true, negatives: "min" } },
    { v: 2, createdAt: "25/11 09:10", author: "Lan", note: "Trạng thái cuối khối viết lại thành \"in motion\"; thoại chồng lên hành động.", checks: { errors: 0, warns: 0 }, taskId: "cgt-20261125-4b77", outcome: "Thành công", active: true, style: { negatives: "min" } },
  ],
  T1C02: [
    { v: 1, createdAt: "25/11 10:12", author: "Lan", note: "Bản đầu theo kịch bản, thoại đe dọa.", checks: { errors: 0, warns: 4 }, taskId: "cgt-20261125-6c19", outcome: "Bị chặn", active: false, style: { dialog: "threat", verb: "forces", negatives: "min" } },
    { v: 2, createdAt: "25/11 10:31", author: "Lan", note: "Đổi thoại sang hóa đơn viện phí kèm hạn chót.", symptom: "Bị chặn \"nội dung không phù hợp\"", checks: { errors: 0, warns: 3 }, taskId: "cgt-20261125-6c20", outcome: "Bị chặn", active: false, style: { dialog: "deadline", verb: "forces", negatives: "min" } },
    { v: 3, createdAt: "25/11 10:58", author: "Lan", note: "Áp cả bộ bản nhẹ cùng lúc: thoại ngắn lạnh về tiền, \"coldly presses\", thêm no violence, no harm.", symptom: "Bị chặn \"nội dung không phù hợp\"", checks: { errors: 0, warns: 2 }, taskId: "cgt-20261125-6c21", outcome: "Thành công", active: true, style: { dialog: "light", verb: "coldly presses", negatives: "full" } },
  ],
  T1C03: [
    { v: 1, createdAt: "25/11 11:20", author: "Minh", note: "Bản đầu, chờ khung cuối T1C02 được xác nhận.", checks: { errors: 2, warns: 1 }, outcome: "Chưa gửi", active: true, style: { negatives: "min" } },
  ],
  T1C04: [
    { v: 1, createdAt: "25/11 11:40", author: "Minh", note: "Bản đầu.", checks: { errors: 0, warns: 0 }, taskId: "cgt-20261125-7f3a", outcome: "Đang chạy", active: true, style: { negatives: "min" } },
  ],
  T1C05: [
    { v: 1, createdAt: "25/11 10:10", author: "Lan", note: "Bản đầu, có ống oxy gắn vào người bệnh.", checks: { errors: 0, warns: 2 }, taskId: "cgt-20261125-5a09", outcome: "Bị chặn", active: false, style: { medical: "oxygen", negatives: "min" } },
    { v: 2, createdAt: "25/11 11:44", author: "Lan", note: "Bản nhẹ: bỏ ống oxy và dây truyền, \"patient monitor\", người bệnh nằm yên.", symptom: "Bị chặn \"nội dung không phù hợp\"", checks: { errors: 0, warns: 0 }, taskId: "cgt-20261125-7f3b", outcome: "Chờ chạy", active: true, style: { medical: "monitor", negatives: "full" } },
  ],
};

export function changedBlocks(a: Record<string, string>, b: Record<string, string>): string[] {
  return BLOCKS.filter((k) => (a[k] ?? "") !== (b[k] ?? ""));
}

export function buildInitialVersions(): Record<string, PromptVersion[]> {
  const out: Record<string, PromptVersion[]> = {};
  for (const [clip, specs] of Object.entries(SPECS)) {
    out[clip] = specs.map((sp, i, arr) => {
      const { style, ...meta } = sp;
      const blocks = composeBlocks(clip, style);
      const prev = i > 0 ? composeBlocks(clip, arr[i - 1].style) : undefined;
      return { ...meta, id: `${clip}-V${sp.v}`, clip, blocks, changed: prev ? changedBlocks(prev, blocks) : [] };
    });
  }
  return out;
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
