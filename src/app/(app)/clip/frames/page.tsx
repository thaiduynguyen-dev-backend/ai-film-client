"use client";

import { ClipPicker } from "@/components/SectionTabs";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle, ArrowDown, ArrowUp, Check, CheckCircle2, Cpu, Plus, Scissors, Send, ShieldCheck, Trash2, X, Layers,
} from "lucide-react";
import { Badge, Bar, Btn, Card, Page, PageHeader, Poster, Segmented } from "@/components/ui";
import FrameThumb from "@/components/FrameThumb";
import VideoFrame from "@/components/VideoFrame";
import { useToast } from "@/components/Toast";
import { MODEL_LIST, type ModelId } from "@/lib/ark";
import { coverage, fmtT } from "@/lib/continuity";
import { useEpisode } from "@/lib/episode";
import { FRAME_SOURCE_LABEL, SIZE_CLASS_LABEL, shots as allShots, previewFrame, videoOf, type SizeClass } from "@/lib/shots";
import { useProject } from "@/lib/store";
import { useClipParam } from "@/lib/useClip";

const MODELS = MODEL_LIST.map((m) => ({ value: m.key, label: m.short === "2.5" ? "Seedance 2.5" : m.short === "2.0" ? "Seedance 2.0" : m.short, limit: m.maxImages }));

const ANGLES: { label: string; sizeClass: SizeClass }[] = [
  { label: "Đối diện", sizeClass: "medium" },
  { label: "Qua vai", sizeClass: "medium" },
  { label: "Từ trên cao", sizeClass: "wide" },
  { label: "Cận mặt", sizeClass: "close" },
];

function FramesInner() {
  const { clips } = useEpisode();
  const sp = useSearchParams();
  const toast = useToast();
  const { frames, packs, toggleRef, moveRef, approveFrame, addFrame, addAngle } = useProject();

  // Clip đang làm (lấy từ thanh trên) là clip NHẬN reference; nguồn khung là các clip chạy trước nó
  const [target] = useClipParam();
  const withVideo = clips.filter((c) => videoOf(c.id)).map((c) => c.id);
  const tIdx = clips.findIndex((c) => c.id === target);
  const before = withVideo.filter((id) => clips.findIndex((c) => c.id === id) < tIdx);
  const defaultSource = before[before.length - 1] ?? withVideo[withVideo.length - 1];
  const shotParam = sp.get("shot");
  const paramSource = allShots.find((s) => s.id === shotParam)?.clip;

  const [srcMap, setSrcMap] = useState<Record<string, string>>({});
  const source = srcMap[target] ?? (paramSource && withVideo.includes(paramSource) ? paramSource : defaultSource);
  const srcShots = allShots.filter((s) => s.clip === source);
  const [shotMap, setShotMap] = useState<Record<string, string>>({});
  const shotId = shotMap[source] ?? (shotParam && srcShots.some((s) => s.id === shotParam) ? shotParam : srcShots[srcShots.length - 1].id);
  const shot = allShots.find((s) => s.id === shotId) ?? srcShots[0];
  const [model, setModel] = useState<ModelId>("2.5");
  const [scope, setScope] = useState<"shot" | "clip">("shot");
  const [scrubMap, setScrubMap] = useState<Record<string, number>>({});
  const scrub = scrubMap[shotId] ?? +(shot.end - 0.04).toFixed(2);
  const setScrub = (t: number) => setScrubMap((m) => ({ ...m, [shotId]: t }));
  const [angle, setAngle] = useState(ANGLES[0].label);

  const limit = MODELS.find((m) => m.value === model)!.limit;
  const targetClip = clips.find((c) => c.id === target)!;
  const staticImgs = targetClip.refs.filter((r) => !r.startsWith("KhungCuoi"));
  const pack = (packs[target] ?? []).map((id) => frames.find((f) => f.id === id)).filter((f): f is NonNullable<typeof f> => !!f);
  const used = staticImgs.length + pack.length;
  const cov = coverage(pack);
  const firstShot = allShots.find((s) => s.clip === target);

  const pickClip = (id: string) => setSrcMap((m) => ({ ...m, [target]: id }));
  const pickShot = (id: string) => setShotMap((m) => ({ ...m, [source]: id }));

  const shown = frames.filter((f) => (scope === "shot" ? f.shot === shotId : allShots.find((s) => s.id === f.shot)?.clip === source));
  const approvedCount = frames.filter((f) => f.approved).length;

  const add = (id: string) => {
    if (!(packs[target] ?? []).includes(id) && used >= limit) {
      toast({ title: `Đã đủ ${limit} ảnh cho ${MODELS.find((m) => m.value === model)!.label}`, desc: "Bỏ bớt một khung trước khi thêm.", tone: "warn" });
      return;
    }
    toggleRef(target, id);
  };

  const cut = () => {
    const f = addFrame(shot.id, scrub);
    if (f) toast({ title: `Đã cắt khung tại ${fmtT(scrub)}`, desc: `${shot.id} · FFmpeg trích từ video của ${shot.clip}` });
  };
  const makeAngle = () => {
    const a = ANGLES.find((x) => x.label === angle)!;
    const f = addAngle(shot.id, a.label, a.sizeClass);
    if (f) toast({ title: `Đã tạo góc phụ: ${a.label.toLowerCase()}`, desc: "Khung mới ở trạng thái chưa xác nhận. Nối API tạo ảnh ở bước sau.", tone: "info" });
  };

  return (
    <Page wide>
      <div className="mb-4"><ClipPicker /></div>
      <PageHeader icon={Layers} help="tab.frames"
        eyebrow="Kho khung hình"
        title="Khung hình và góc máy"
        desc="Khung cuối từng shot được cắt từ video, kèm các góc phụ, để chọn làm reference cho clip kế. Gói reference giữ đúng thứ tự đính kèm."
        tag={<Badge tone="info">{frames.length} khung · {approvedCount} đã xác nhận</Badge>}
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-5">
          {/* Nguồn và đích */}
          <Card pad>
            <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
              <div>
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">Clip nguồn (đã có video)</div>
                <Segmented value={source} onChange={pickClip} options={withVideo.map((id) => ({ value: id, label: id }))} />
              </div>
              <div>
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">Đang làm gói reference cho</div>
                <div className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface-2 px-3">
                  <span className="font-mono text-[14px] font-semibold">{target}</span>
                  <span className="text-[11.5px] text-subtle">đổi clip ở thanh phía trên</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Chọn shot */}
          <div>
            <div className="mb-2 text-[13px] font-medium">Shot của {source}</div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {srcShots.map((s) => {
                const end = previewFrame(frames, s.id);
                const on = s.id === shotId;
                const inPack = (packs[target] ?? []).some((id) => frames.find((f) => f.id === id)?.shot === s.id);
                return (
                  <button
                    key={s.id}
                    onClick={() => pickShot(s.id)}
                    className={`surface lift flex w-[228px] shrink-0 items-center gap-3 rounded-xl p-2.5 text-left ${on ? "!border-accent ring-2 ring-accent/35" : ""}`}
                  >
                    <div className="w-[50px] shrink-0">{end ? <FrameThumb frame={end} showMeta={false} /> : <Poster name={s.id} kind="frame" />}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-accent">S{s.n}</span>
                        <span className="font-mono text-[10.5px] text-subtle">{fmtT(s.start)}–{fmtT(s.end)}</span>
                      </div>
                      <div className="mt-0.5 text-[12px] font-medium">{s.size}</div>
                      <div className="truncate font-mono text-[10.5px] text-subtle">{s.station}</div>
                      {inPack && <div className="mt-1"><Badge tone="info" dot={false}>trong gói</Badge></div>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Công cụ cắt khung và góc phụ */}
          <Card help="card.frameTools" title={`Công cụ khung · ${shot.id}`} desc={`${shot.size} · ${shot.angle} · ${shot.station}. Kéo thanh để chọn mốc cắt trong shot (${fmtT(shot.start)} đến ${fmtT(shot.end)}).`}>
            <div className="grid gap-6 px-5 pb-5 md:grid-cols-[110px_1fr]">
              <div className="w-[110px]">
                {videoOf(shot.clip) ? <VideoFrame clip={shot.clip} t={scrub} className="w-full" caption={fmtT(scrub)} /> : <Poster name={`${shot.id}-scrub-${scrub}`} kind="frame" className="w-full" caption={fmtT(scrub)} />}
              </div>
              <div className="space-y-5">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                    <span className="font-medium">Cắt từ video</span>
                    <span className="font-mono text-muted">t = {fmtT(scrub)}</span>
                  </div>
                  <input
                    type="range"
                    min={shot.start}
                    max={shot.end}
                    step={0.04}
                    value={scrub}
                    onChange={(e) => setScrub(+e.target.value)}
                    className="w-full"
                    style={{ accentColor: "var(--accent)" }}
                    aria-label="Mốc cắt khung"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-subtle"><span>{fmtT(shot.start)}</span><span>{fmtT(shot.end)}</span></div>
                  <div className="mt-2 flex items-center gap-2">
                    <Btn variant="primary" size="sm" icon={Scissors} onClick={cut}>Cắt khung tại {fmtT(scrub)}</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => setScrub(+(shot.end - 0.04).toFixed(2))}>Về cuối shot</Btn>
                  </div>
                </div>

                <div className="border-t border-line pt-4">
                  <div className="mb-1.5 flex items-center gap-2 text-[12.5px] font-medium">
                    <Cpu size={14} className="text-accent" /> Tạo góc phụ từ khung cuối
                    <Badge tone="warn" dot={false}>chưa kiểm chứng</Badge>
                  </div>
                  <p className="mb-2 text-[12px] text-muted">Sinh thêm góc nhìn khác của cùng trạng thái cuối để làm reference. Cần thử trên API ảnh của BytePlus trước khi tin kết quả.</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={angle}
                      onChange={(e) => setAngle(e.target.value)}
                      className="h-8 rounded-lg border border-line-strong bg-surface-2 px-2.5 text-[13px] outline-none focus:border-accent"
                    >
                      {ANGLES.map((a) => <option key={a.label}>{a.label}</option>)}
                    </select>
                    <Btn size="sm" icon={Plus} onClick={makeAngle}>Tạo góc phụ</Btn>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Ứng viên */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="text-[13px] font-medium">Khung ứng viên</div>
              <Segmented value={scope} onChange={setScope} options={[{ value: "shot", label: `Shot ${shot.id.slice(-2)}`, count: frames.filter((f) => f.shot === shotId).length }, { value: "clip", label: `Cả ${source}`, count: frames.filter((f) => allShots.find((s) => s.id === f.shot)?.clip === source).length }]} />
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-4">
              {shown.map((f, i) => {
                const idx = (packs[target] ?? []).indexOf(f.id);
                const inPack = idx >= 0;
                return (
                  <div key={f.id} className="surface reveal rounded-xl p-2.5" style={{ "--i": i } as React.CSSProperties}>
                    <FrameThumb frame={f} className="mx-auto w-[96px]" order={inPack ? staticImgs.length + idx + 1 : undefined} selected={inPack} />
                    <div className="mt-2.5 px-0.5">
                      <div className="truncate text-[12.5px] font-medium">{f.label}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10.5px] text-subtle">
                        <span>{f.shot.slice(-2)}</span><span>·</span><span>{f.angle}</span><span>·</span><span>{FRAME_SOURCE_LABEL[f.source]}</span>
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <Btn size="sm" variant={inPack ? "secondary" : "primary"} className="flex-1 !px-2" icon={inPack ? Check : Plus} onClick={() => add(f.id)}>
                          {inPack ? "Trong gói" : "Thêm vào gói"}
                        </Btn>
                        {!f.approved && <Btn size="sm" variant="ghost" className="!px-2" title="Xác nhận khung này" onClick={() => { approveFrame(f.id); toast({ title: "Đã xác nhận khung", desc: `${f.shot} · ${fmtT(f.t)}` }); }}><ShieldCheck size={15} /></Btn>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Gói reference */}
        <aside className="xl:sticky xl:top-20 xl:self-start">
          <Card
            title={`Gói reference · ${target}`}
            desc="Thứ tự ở đây là thứ tự đính kèm vào API"
            right={<Segmented value={model} onChange={setModel} options={MODELS.map((m) => ({ value: m.value, label: m.label }))} />}
          >
            <div className="space-y-4 px-5 pb-5">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                  <span className="text-muted">Ảnh đính kèm</span>
                  <span className={`font-mono tabular-nums ${used > limit ? "text-err" : ""}`}>{used} / {limit}</span>
                </div>
                <Bar value={(used / limit) * 100} tone={used > limit ? "err" : used > limit * 0.8 ? "warn" : "info"} />
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">Tài sản tự động ({staticImgs.length} ảnh · {targetClip.audio.length} audio)</div>
                <div className="flex flex-wrap gap-1.5">
                  {staticImgs.map((r) => <span key={r} className="rounded-md bg-surface-2 px-2 py-1 font-mono text-[11px] text-muted ring-1 ring-inset ring-line">{r}</span>)}
                  {targetClip.audio.map((a) => <span key={a} className="rounded-md bg-accent/10 px-2 py-1 font-mono text-[11px] text-accent ring-1 ring-inset ring-accent/25">♪ {a}</span>)}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-subtle">Khung cuối ({pack.length})</div>
                  {pack.length > 0 && <button onClick={() => pack.forEach((f) => toggleRef(target, f.id))} className="text-[11.5px] text-subtle hover:text-err">Xóa hết</button>}
                </div>
                {pack.length === 0 && <div className="rounded-lg border border-dashed border-line-strong p-4 text-center text-[12.5px] text-subtle">Chưa có khung nào. Thêm từ danh sách bên trái.</div>}
                <ol className="space-y-2">
                  {pack.map((f, i) => (
                    <li key={f.id} className="reveal flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 p-2" style={{ "--i": i } as React.CSSProperties}>
                      <span className="w-4 text-center text-[11px] font-bold text-accent">{staticImgs.length + i + 1}</span>
                      <div className="w-10 shrink-0"><FrameThumb frame={f} showMeta={false} /></div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12.5px] font-medium">{f.shot} · {f.label}</div>
                        <div className="flex items-center gap-1.5 text-[10.5px] text-subtle">
                          <span>{SIZE_CLASS_LABEL[f.sizeClass]}</span><span>·</span><span>{f.station}</span>
                        </div>
                        {!f.approved && <div className="mt-0.5 flex items-center gap-1 text-[10.5px] text-err"><AlertTriangle size={10} /> chưa xác nhận</div>}
                      </div>
                      <div className="flex flex-col">
                        <button disabled={i === 0} onClick={() => moveRef(target, f.id, -1)} className="rounded p-0.5 text-subtle transition hover:bg-surface-3 hover:text-fg disabled:opacity-25" aria-label="Lên"><ArrowUp size={13} /></button>
                        <button disabled={i === pack.length - 1} onClick={() => moveRef(target, f.id, 1)} className="rounded p-0.5 text-subtle transition hover:bg-surface-3 hover:text-fg disabled:opacity-25" aria-label="Xuống"><ArrowDown size={13} /></button>
                      </div>
                      <button onClick={() => toggleRef(target, f.id)} className="rounded p-1 text-subtle transition hover:bg-err/10 hover:text-err" aria-label="Bỏ khỏi gói"><Trash2 size={14} /></button>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Độ phủ góc */}
              <div className={`rounded-xl border p-3 ${cov.ok ? "border-ok/25 bg-ok/5" : "border-warn/30 bg-warn/5"}`}>
                <div className="flex items-center gap-2 text-[12.5px] font-medium">
                  {cov.ok ? <CheckCircle2 size={14} className="text-ok" /> : <AlertTriangle size={14} className="text-warn" />}
                  Độ phủ góc: {cov.ok ? "đủ để định vị" : "còn thiếu"}
                </div>
                <div className="mt-2 flex gap-1.5">
                  {(["wide", "medium", "close"] as SizeClass[]).map((k) => (
                    <span key={k} className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${cov.classes.includes(k) ? "bg-ok/15 text-ok" : "bg-surface-3 text-subtle"}`}>
                      {cov.classes.includes(k) ? "✓" : "–"} {SIZE_CLASS_LABEL[k]}
                    </span>
                  ))}
                </div>
                {!cov.ok && <p className="mt-2 text-[11.5px] text-muted">Nên có ít nhất 2 lớp cỡ cảnh khác nhau, trong đó có Wide, để Seedance định vị đúng người và đồ.</p>}
              </div>

              {/* Kiểm tra với shot 1 của clip đích */}
              {firstShot && pack.some((f) => f.station === firstShot.station && f.sizeClass === firstShot.sizeClass) && (
                <div className="flex gap-2 rounded-xl border border-warn/30 bg-warn/5 p-3 text-[12px] text-muted">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
                  <span>Có khung trùng cả trạm ({firstShot.station}) và lớp cỡ cảnh ({SIZE_CLASS_LABEL[firstShot.sizeClass]}) với shot 1 của {target}. Seedance dễ chép nguyên khung. Đổi cỡ cảnh hoặc trạm của shot 1.</span>
                </div>
              )}

              <Btn
                variant="primary"
                className="w-full"
                icon={Send}
                disabled={pack.length === 0}
                onClick={() => toast({ title: `Đã ghi ${pack.length} khung vào REFERENCES của ${target}`, desc: "Khối REFERENCES tự sinh theo đúng thứ tự đính kèm." })}
              >
                Ghi vào khối REFERENCES
              </Btn>
              {pack.some((f) => !f.approved) && (
                <p className="flex items-center gap-1.5 text-[11.5px] text-err"><X size={11} /> Còn khung chưa xác nhận: clip sẽ bị chặn khi gửi.</p>
              )}
            </div>
          </Card>
        </aside>
      </div>
    </Page>
  );
}

/** Chưa có shot hay video thì chưa có khung nào để cắt: hiện trạng thái trống thay vì giả vờ có dữ liệu. */
function FramesGate() {
  if (allShots.length === 0) {
    return (
      <Page>
        <PageHeader icon={Layers} help="tab.frames"
          eyebrow="Kho khung hình"
          title="Khung hình và góc máy"
          desc="Khung cuối từng shot được cắt từ video, kèm các góc phụ, để chọn làm reference cho clip kế. Gói reference giữ đúng thứ tự đính kèm."
        />
        <div className="surface rounded-2xl px-8 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><Layers size={26} /></div>
          <h2 className="mt-5 text-[20px] font-semibold tracking-tight">Chưa có khung hình nào</h2>
          <p className="mx-auto mt-2 max-w-[520px] text-[14px] text-muted">
            Khung hình có sau khi clip chạy xong và có video: tool cắt khung cuối của từng shot từ video bằng FFmpeg, theo các mốc giây trong timeline của prompt.
          </p>
        </div>
      </Page>
    );
  }
  return <FramesInner />;
}

export default function FramesPage() {
  return (
    <Suspense fallback={null}>
      <FramesGate />
    </Suspense>
  );
}
