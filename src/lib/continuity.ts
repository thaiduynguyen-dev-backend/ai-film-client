import { shots as allShots, SIZE_CLASS_LABEL, type Frame, type Shot, type SizeClass } from "./shots";

export type Issue = { level: "error" | "warn"; code: string; msg: string };

export type Link = {
  id: string;
  from: Shot;
  to: Shot;
  /** nối giữa hai clip (cần khung cuối đã xác nhận) hay nối trong cùng clip */
  cross: boolean;
  issues: Issue[];
};

const SIDE: Record<string, string> = { L: "trái màn", C: "giữa", R: "phải màn" };

/**
 * Kiểm tra mối nối giữa khung cuối của `from` và shot đầu của `to`.
 * Bám theo kiem_noi_clip của skill dựng phim:
 *  - Shot sau phải khác khung cuối ở CẢ trạm máy lẫn lớp cỡ cảnh (nếu trùng cả hai là ERROR).
 *  - Nhân vật không được đảo bên màn hình qua cú cắt (nguy cơ vi phạm trục 180°).
 *  - Nối giữa hai clip chỉ hợp lệ khi khung cuối đã được người xác nhận.
 */
export function checkLink(from: Shot, to: Shot, endFrame: Frame | undefined, cross: boolean): Issue[] {
  const issues: Issue[] = [];

  if (from.station === to.station && from.sizeClass === to.sizeClass) {
    issues.push({
      level: "error", code: "NOI01",
      msg: `Trùng cả trạm máy (${to.station}) và lớp cỡ cảnh (${SIZE_CLASS_LABEL[to.sizeClass]}) với khung cuối trước. Đổi một trong hai.`,
    });
  }

  if (to.startScreen) {
    for (const [who, side] of Object.entries(to.startScreen)) {
      const prev = from.chars.find((x) => x.who === who);
      if (prev && prev.screen !== side) {
        issues.push({
          level: "warn", code: "NOI02",
          msg: `${who} đảo bên màn hình qua cú cắt (${SIDE[prev.screen]} → ${SIDE[side]}): nguy cơ vi phạm trục 180°.`,
        });
      }
    }
  }

  const unknown = from.chars.filter((x) => x.lh === "?" || x.rh === "?");
  if (unknown.length > 0) {
    issues.push({ level: "warn", code: "NOI03", msg: `Chưa rõ tay của ${unknown.map((x) => x.who).join(", ")} ở khung cuối: không dùng làm điều kiện đầu cảnh.` });
  }

  if (cross && endFrame && !endFrame.approved) {
    issues.push({ level: "error", code: "NOI04", msg: "Khung cuối chưa được xác nhận nên chưa được dùng làm reference cho clip sau." });
  }
  if (cross && !endFrame) {
    issues.push({ level: "warn", code: "NOI05", msg: "Clip trước chưa có video nên chưa có khung cuối." });
  }
  return issues;
}

export function buildLinks(frames: Frame[]): Link[] {
  const clips = Array.from(new Set(allShots.map((s) => s.clip)));
  const out: Link[] = [];
  for (const clip of clips) {
    const list = allShots.filter((s) => s.clip === clip);
    for (let i = 0; i < list.length - 1; i++) {
      out.push({ id: `${list[i].id}>${list[i + 1].id}`, from: list[i], to: list[i + 1], cross: false, issues: checkLink(list[i], list[i + 1], frames.find((f) => f.id === `${list[i].id}-e`), false) });
    }
  }
  for (let k = 0; k < clips.length - 1; k++) {
    const a = allShots.filter((s) => s.clip === clips[k]);
    const b = allShots.filter((s) => s.clip === clips[k + 1]);
    const last = a[a.length - 1];
    const first = b[0];
    out.push({ id: `${last.id}>${first.id}`, from: last, to: first, cross: true, issues: checkLink(last, first, frames.find((f) => f.id === `${last.id}-e`), true) });
  }
  return out;
}

export type Coverage = { classes: SizeClass[]; missing: SizeClass[]; ok: boolean; angles: number };

/** Độ phủ góc của một gói reference: nên có tối thiểu 2 lớp cỡ cảnh khác nhau, trong đó có wide. */
export function coverage(frames: Frame[]): Coverage {
  const classes = Array.from(new Set(frames.map((f) => f.sizeClass)));
  const want: SizeClass[] = ["wide", "medium", "close"];
  const missing = want.filter((w) => !classes.includes(w));
  return { classes, missing, ok: classes.length >= 2 && classes.includes("wide"), angles: new Set(frames.map((f) => f.station + f.sizeClass)).size };
}

export const fmtT = (t: number) => `${t.toFixed(1).replace(".", ",")}s`;
