"use client";

import { audioUrl } from "@/lib/assetImages";

/** Mã hóa một đoạn AudioBuffer thành WAV 16-bit PCM (giữ số kênh và tần số gốc). */
export function toWav(buf: AudioBuffer, from: number, to: number): Blob {
  const rate = buf.sampleRate;
  const a = Math.max(0, Math.floor(from * rate));
  const b = Math.min(buf.length, Math.ceil(to * rate));
  const n = Math.max(0, b - a);
  const ch = buf.numberOfChannels;
  const bytes = n * ch * 2;
  const out = new DataView(new ArrayBuffer(44 + bytes));
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); out.setUint32(4, 36 + bytes, true); str(8, "WAVE"); str(12, "fmt ");
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  str(36, "data"); out.setUint32(40, bytes, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = a; i < b; i++) {
    for (let c = 0; c < ch; c++) {
      const s = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([out.buffer], { type: "audio/wav" });
}

/** Chia ngân sách thời lượng cho các audio: file ngắn giữ nguyên, phần dư chia đều cho file dài. Trả về số giây giữ lại của từng file. */
export function shareSeconds(durs: number[], budget: number): number[] {
  const out = durs.map(() => 0);
  let left = budget;
  let todo = durs.map((_, i) => i).sort((a, b) => durs[a] - durs[b]);
  while (todo.length) {
    const fair = left / todo.length;
    const i = todo[0];
    if (durs[i] <= fair) { out[i] = durs[i]; left -= durs[i]; todo = todo.slice(1); }
    else { todo.forEach((k) => { out[k] = Math.floor(fair * 10) / 10; }); break; }
  }
  return out;
}

/** Lấy `seconds` giây đầu tiếng nói (bỏ khoảng lặng đầu) của audio trên R2, trả về file WAV mới. */
export async function cutAudio(key: string, seconds: number): Promise<File> {
  const url = await audioUrl(key);
  if (!url) throw new Error("không lấy được đường dẫn audio");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`tải audio lỗi ${res.status}`);
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await res.arrayBuffer());
    const d = buf.getChannelData(0);
    let first = 0;
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 0.02) { first = i; break; }
    const from = Math.max(0, first / buf.sampleRate - 0.05);
    return new File([toWav(buf, from, Math.min(buf.duration, from + seconds))], "cut.wav", { type: "audio/wav" });
  } finally {
    void ctx.close();
  }
}
