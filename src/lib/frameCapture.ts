/** Chụp một khung hình từ video thành file ảnh PNG (ở trình duyệt, không cần FFmpeg). */
export type FrameAt = "first" | "last" | number;

const wait = (v: HTMLVideoElement, ev: string) =>
  new Promise<void>((res, rej) => {
    const ok = () => { v.removeEventListener(ev, ok); v.removeEventListener("error", bad); res(); };
    const bad = () => { v.removeEventListener(ev, ok); v.removeEventListener("error", bad); rej(new Error("không đọc được video")); };
    v.addEventListener(ev, ok);
    v.addEventListener("error", bad);
  });

export async function captureFrame(url: string, at: FrameAt): Promise<File> {
  const v = document.createElement("video");
  v.crossOrigin = "anonymous";
  v.muted = true;
  v.preload = "auto";
  v.src = url;
  await wait(v, "loadeddata");
  const d = Number.isFinite(v.duration) ? v.duration : 0;
  const t = at === "first" ? 0 : at === "last" ? Math.max(0, d - 0.05) : Math.min(Math.max(0, at), Math.max(0, d - 0.01));
  if (Math.abs(v.currentTime - t) > 0.001) {
    const seeked = wait(v, "seeked");
    v.currentTime = t;
    await seeked;
  }
  const c = document.createElement("canvas");
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  const g = c.getContext("2d");
  if (!g || !c.width) throw new Error("video chưa có hình");
  g.drawImage(v, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
  if (!blob) throw new Error("không chụp được khung hình");
  return new File([blob], "frame.png", { type: "image/png" });
}
