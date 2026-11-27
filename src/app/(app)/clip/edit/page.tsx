"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertOctagon, AlertTriangle, ChevronDown, CircleCheck, FlaskConical, ImageIcon, Music2, Play, RefreshCw, Save, Send, ShieldCheck, Wallet,
} from "lucide-react";
import { Badge, Btn, Poster, Segmented } from "@/components/ui";
import { useToast } from "@/components/Toast";
import ShotBoard from "@/components/ShotBoard";
import Composer from "@/components/Composer";
import Hint from "@/components/Hint";
import { VideoDialog } from "@/components/ClipPlayer";
import { SHOT_COLORS, blockColor } from "@/lib/palette";
import { parseView } from "@/lib/nav";
import { BLOCKS, blockBudget, clips as initial, project, type Clip } from "@/lib/mock";
import { shots as allShots, videoOf } from "@/lib/shots";
import { ARK_MODELS, costOf, usd, wordCount } from "@/lib/ark";
import { MULTI_BLOCK_OK, SYMPTOMS, changedBlocks, composeBlocks } from "@/lib/prompts";
import { useProject } from "@/lib/store";
import { useClipParam } from "@/lib/useClip";

const statusTone = { "Nháp": "idle", "Sẵn sàng": "info", "Đang chạy": "info", "Thành công": "ok", "Lỗi": "err", "Bị chặn": "err" } as const;
const riskTone = { "Thấp": "ok", "Trung bình": "warn", "Cao": "err" } as const;
const fmt = (n: number) => n.toLocaleString("vi-VN");
const hueOf = blockColor;

export default function Clips() {
  const { versions, saveVersion } = useProject();
  // Prompt trong trình soạn bắt đầu từ phiên bản đang dùng của từng clip
  const [list, setList] = useState<Clip[]>(() =>
    initial.map((c) => {
      const vs = versions[c.id] ?? [];
      const act = vs.find((x) => x.active) ?? vs[vs.length - 1];
      return act ? { ...c, blocks: { ...act.blocks } } : c;
    }),
  );
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [symptom, setSymptom] = useState("");
  const [id] = useClipParam();
  const [open, setOpen] = useState<string>("TIMELINE");
  const [watch, setWatch] = useState(false);
  const [tab, setTab] = useState<"check" | "refs" | "send">("check");
  const view = parseView(useSearchParams().get("view"));
  const clip = list.find((c) => c.id === id)!;
  const toast = useToast();

  const lens = useMemo(() => BLOCKS.map((b) => clip.blocks[b]?.length ?? 0), [clip]);
  const total = lens.reduce((a, b) => a + b, 0);
  const words = useMemo(() => wordCount(BLOCKS.map((b) => clip.blocks[b] ?? "").join(" ")), [clip]);
  const over = total > project.charLimit;
  const nearly = total > project.charTarget;
  const errors = clip.checks.filter((c) => c.level === "ERROR");
  const warns = clip.checks.filter((c) => c.level === "WARN");
  const parent = clip.dependsOn ? list.find((c) => c.id === clip.dependsOn) : undefined;
  const parentLocked = !!parent && parent.status !== "Thành công";
  const canSend = !over && errors.length === 0 && !parentLocked;
  const shots = allShots.filter((x) => x.clip === clip.id);

  const edit = (block: string, value: string) =>
    setList((s) => s.map((c) => (c.id === id ? { ...c, blocks: { ...c.blocks, [block]: value } } : c)));
  const latest = (versions[clip.id] ?? []).slice(-1)[0];
  const nextV = (latest?.v ?? 0) + 1;
  const dirty = latest ? changedBlocks(latest.blocks, clip.blocks) : [];
  const multiOk = symptom === MULTI_BLOCK_OK;

  const lightVersion = () => {
    const blocks = composeBlocks(clip.id, { dialog: "light", verb: "coldly presses", negatives: "full", medical: "monitor" });
    const nv = saveVersion(clip.id, blocks, "Áp cả bộ bản nhẹ cùng lúc: thoại ngắn lạnh, hành động nhẹ, bỏ chi tiết y tế, từ ngữ nhẹ.", MULTI_BLOCK_OK);
    setList((s) => s.map((c) => (c.id === id ? { ...c, blocks, versions: nv.v, risk: "Trung bình" } : c)));
    toast({ title: `Đã tạo bản nhẹ ${nv.id}`, desc: "Áp cả bộ nhẹ cùng lúc. Bản cũ vẫn được giữ trong Thư viện prompt.", tone: "info" });
  };

  const confirmSave = () => {
    const nv = saveVersion(clip.id, clip.blocks, note.trim() || "Cập nhật prompt.", symptom || undefined);
    setList((s) => s.map((c) => (c.id === clip.id ? { ...c, versions: nv.v } : c)));
    setSaving(false);
    setNote("");
    setSymptom("");
    toast({ title: `Đã lưu ${nv.id}`, desc: `${nv.changed.length} khối đã đổi so với V${nv.v - 1}. Xem trong Thư viện prompt.` });
  };

  // Mock luồng gửi: vào hàng đợi, chạy, rồi hoàn tất. Nối API thật sau.
  const send = (opts?: { draft: boolean }) => {
    const cid = id;
    if (opts?.draft) {
      // Bản thử (draft 480p): không đổi trạng thái clip, không tạo phiên bản
      toast({ title: `${cid} bản thử đã vào hàng đợi`, desc: "Draft 480p, tính phí theo giá 480p. Duyệt xong mới chạy bản chính.", tone: "info" });
      setTimeout(() => toast({ title: `${cid} bản thử hoàn tất`, desc: "Xem ở Hàng đợi API. Clip vẫn ở trạng thái cũ." }), 2600);
      return;
    }
    // Mỗi lần gửi API gắn với đúng một phiên bản: có thay đổi chưa lưu thì tự lưu trước khi gửi
    if (dirty.length > 0) saveVersion(cid, clip.blocks, "Tự lưu trước khi gửi API.", undefined, "Đang chạy");
    setList((s) => s.map((c) => (c.id === cid ? { ...c, status: "Đang chạy" } : c)));
    toast({ title: `${cid} đã vào hàng đợi`, desc: "Gửi tới BytePlus ModelArk. Video và khung cuối sẽ được tải về storage riêng khi xong.", tone: "info" });
    setTimeout(() => {
      setList((s) => s.map((c) => (c.id === cid ? { ...c, status: "Thành công" } : c)));
      toast({ title: `${cid} hoàn tất`, desc: "Đã tải video và khung cuối về storage riêng." });
    }, 3800);
  };

  const recheck = () =>
    toast({ title: "Đã chạy lại bộ kiểm", desc: `${errors.length} lỗi ERROR, ${warns.length} cảnh báo.`, tone: errors.length ? "error" : warns.length ? "warn" : "success" });

  return (
    <div className={`grid h-[calc(100vh-104px)] ${view === "compose" ? "grid-cols-[minmax(0,1fr)]" : "grid-cols-[minmax(0,1fr)_344px]"}`}>
      {/* ===== Trình soạn ===== */}
      <section className="min-h-0 min-w-0 overflow-y-auto">
        <div className="mx-auto max-w-[1040px] px-7 py-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-[22px] font-semibold tracking-tight">{clip.id}</h1>
            <Badge tone={statusTone[clip.status]}>{clip.status}</Badge>
            <Badge tone={riskTone[clip.risk]}>Rủi ro {clip.risk}</Badge>
            <div className="ml-auto flex items-center gap-2">
              {dirty.length > 0 && <Badge tone="warn">{dirty.length} khối chưa lưu</Badge>}
              <Btn size="sm" variant={dirty.length > 0 ? "primary" : "secondary"} icon={Save} disabled={dirty.length === 0} onClick={() => setSaving(true)}>Lưu phiên bản</Btn>
              <Btn size="sm" icon={Play} disabled={clip.status !== "Thành công" || !videoOf(clip.id)} onClick={() => setWatch(true)}>Xem video</Btn>
              <Link href={`/clip/versions?clip=${clip.id}`}><Btn size="sm" icon={FlaskConical}>Phiên bản V{latest?.v ?? clip.versions}</Btn></Link>
            </div>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            <span>Cảnh {clip.scene}</span><span>{clip.dur} giây</span><span>{clip.shots} shot</span><span>{project.ratio}</span>
          </div>

          {view === "compose" ? (
            <div className="mt-5">
              <Composer
                key={clip.id}
                clip={clip}
                shots={shots}
                text={clip.blocks.TIMELINE ?? ""}
                onText={(v) => edit("TIMELINE", v)}
                total={total}
                words={words}
                over={over}
                parent={parent}
                parentLocked={parentLocked}
                nextV={nextV}
                dirtyCount={dirty.length}
                onSend={send}
                onLight={lightVersion}
                onSave={() => setSaving(true)}
              />
            </div>
          ) : (
          <>
          {/* Shot timeline */}
          <div className="surface mt-5 rounded-xl p-4">
            <div className="flex items-baseline justify-between">
              <div className="text-[13px] font-medium">Timeline shot</div>
              <div className="text-xs text-subtle">{shots.length - 1} cú cắt · mốc cắt khớp ranh giới khối</div>
            </div>
            <div className="mt-3 flex h-12 gap-1">
              {shots.map((s, i) => (
                <div
                  key={s.id}
                  className="flex min-w-0 flex-col justify-between rounded-md px-2 py-1.5"
                  style={{ flex: s.end - s.start, background: `color-mix(in srgb, ${SHOT_COLORS[i % 5]} 18%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${SHOT_COLORS[i % 5]} 45%, transparent)` }}
                  title={s.action}
                >
                  <span className="truncate text-[11px] font-semibold" style={{ color: SHOT_COLORS[i % 5] }}>S{s.n} · {s.size}</span>
                  <span className="font-mono text-[10px] text-muted">{s.start.toFixed(1)}–{s.end.toFixed(1)}s</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mb-4 mt-6 flex items-baseline justify-between">
            <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{view === "shots" ? "Các shot của clip" : "Soạn prompt (12 khối)"}<Hint k={view === "shots" ? "tab.shots" : "tab.prompt"} /></h2>
            <span className="text-xs text-subtle">{view === "shots" ? "Mỗi shot có khung đầu, khung cuối và kiểm tra nối" : "Tiếng Anh · mỗi khối đếm ký tự"}</span>
          </div>

          {view === "shots" ? (
            <div className="pl-[52px]"><ShotBoard clipId={clip.id} /></div>
          ) : (
            <>
          {/* Budget */}
          <div className="surface mt-0 rounded-xl p-4">
            <div className="flex items-baseline justify-between">
              <div className="text-[13px] font-medium">Ngân sách ký tự</div>
              <div className={`font-mono text-sm tabular-nums ${over ? "text-err" : nearly ? "text-warn" : "text-fg"}`}>
                {fmt(total)} <span className="text-subtle">/ {fmt(project.charLimit)}</span>
              </div>
            </div>
            <div className="relative mt-3 h-3 overflow-hidden rounded-full bg-surface-3">
              <div className="flex h-full" style={{ width: `${Math.min(100, (total / project.charLimit) * 100)}%` }}>
                {lens.map((l, i) => (
                  <div key={i} className="h-full border-r border-bg/60 transition-all" style={{ width: `${(l / Math.max(total, 1)) * 100}%`, background: hueOf(i) }} title={`${BLOCKS[i]}: ${fmt(l)}`} />
                ))}
              </div>
              <div className="absolute inset-y-0 w-px bg-warn/80" style={{ left: `${(project.charTarget / project.charLimit) * 100}%` }} title="Mục tiêu 14.500" />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
              {BLOCKS.map((b, i) => (
                <button key={b} onClick={() => setOpen(b)} className="flex items-center gap-1.5 text-[11px] text-muted hover:text-fg">
                  <span className="h-2 w-2 rounded-sm" style={{ background: hueOf(i) }} />{b}
                </button>
              ))}
            </div>
            {over && <p className="mt-2 text-xs text-err">Vượt giới hạn {fmt(project.charLimit)} ký tự. Cắt theo thứ tự ở Phụ lục A, không cắt Lighting, HARD RULES, CAST RULES.</p>}
          </div>

          {/* Blocks */}
          <div className="mt-6 mb-2 flex items-center justify-between">
            <h2 className="text-[14px] font-semibold">Khung prompt 12 khối</h2>
            <span className="text-xs text-subtle">Tiếng Anh · mỗi khối đếm ký tự</span>
          </div>
          <div className="surface divide-y divide-line overflow-hidden rounded-xl">
            {BLOCKS.map((b, i) => {
              const text = clip.blocks[b] ?? "";
              const isOpen = open === b;
              return (
                <div key={b}>
                  <button onClick={() => setOpen(isOpen ? "" : b)} className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${isOpen ? "bg-surface-2/70" : "hover:bg-surface-2/50"}`}>
                    <span className="h-5 w-1 rounded-full" style={{ background: hueOf(i) }} />
                    <span className="w-5 text-xs tabular-nums text-subtle">{i + 1}</span>
                    <span className="flex-1 text-[13.5px] font-medium">{b}</span>
                    <span className="font-mono text-xs tabular-nums text-muted">{fmt(text.length)}</span>
                    <span className="hidden w-36 whitespace-nowrap text-right text-[11px] text-subtle sm:block">ngân sách {blockBudget[b]}</span>
                    <ChevronDown size={15} className={`text-subtle transition ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <div className="overflow-hidden">
                      <div className="bg-surface-2/40 px-4 pb-4 pt-1">
                        <textarea
                        value={text}
                        onChange={(e) => edit(b, e.target.value)}
                        spellCheck={false}
                        rows={b === "TIMELINE" || b === "SPATIAL LOCK" ? 12 : 6}
                        className="w-full resize-y rounded-lg border border-line-strong bg-bg/60 p-3.5 font-mono text-[12px] leading-[1.7] text-fg/90 outline-none focus:border-accent"
                      />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
            </>
          )}
          </>
          )}
        </div>
      </section>

      {/* ===== Inspector ===== */}
      {view !== "compose" && <aside className="flex min-h-0 flex-col border-l border-line bg-surface/40">
        <div className="px-4 pt-4 pb-3">
          <Segmented
            full
            value={tab}
            onChange={setTab}
            options={[
              { value: "check", label: "Kiểm tra", count: clip.checks.length },
              { value: "refs", label: "Tham chiếu", count: clip.refs.length + clip.audio.length },
              { value: "send", label: "Gửi" },
            ]}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {tab === "check" && (
            <div className="space-y-3">
              <div className={`flex items-center gap-3 rounded-xl border p-3.5 ${errors.length ? "border-err/30 bg-err/5" : warns.length ? "border-warn/30 bg-warn/5" : "border-ok/30 bg-ok/5"}`}>
                {errors.length ? <AlertOctagon className="text-err" size={20} /> : warns.length ? <AlertTriangle className="text-warn" size={20} /> : <ShieldCheck className="text-ok" size={20} />}
                <div className="flex-1">
                  <div className="text-[13.5px] font-medium">{errors.length ? `${errors.length} lỗi chặn gửi` : warns.length ? "Chỉ còn cảnh báo" : "Sẵn sàng"}</div>
                  <div className="text-xs text-muted">{errors.length} ERROR · {warns.length} WARN</div>
                </div>
                <Btn size="sm" icon={RefreshCw} onClick={recheck}>Chạy lại</Btn>
              </div>
              {clip.checks.map((k, i) => (
                <div key={clip.id + i} className="surface reveal rounded-xl p-3.5" style={{ "--i": i + 1 } as React.CSSProperties}>
                  <div className="flex items-center gap-2">
                    <Badge tone={k.level === "ERROR" ? "err" : "warn"}>{k.code}</Badge>
                    <span className="truncate font-mono text-[11px] text-subtle">{k.where}</span>
                  </div>
                  <p className="mt-2 text-[13px]">{k.msg}</p>
                  {k.level === "WARN" && <button className="mt-2 text-xs text-accent hover:underline">Đánh dấu đã xem</button>}
                </div>
              ))}
              {clip.checks.length === 0 && (
                <div className="flex items-center gap-2 px-1 text-[13px] text-muted"><CircleCheck size={15} className="text-ok" /> kiem_prompt, kiem_khung, kiem_noi_clip đều đạt.</div>
              )}
              {clip.status === "Bị chặn" && (
                <div className="rounded-xl border border-err/30 bg-err/5 p-4">
                  <div className="text-[13.5px] font-semibold text-err">Bị chặn kiểm duyệt</div>
                  <p className="mt-1.5 text-[12.5px] text-muted">Không sửa từng khối vì mỗi lần chạy tốn tiền. Áp cả bộ nhẹ cùng lúc: thoại, hành động, hình ảnh, từ ngữ.</p>
                  <Btn variant="primary" size="sm" className="mt-3 w-full" onClick={lightVersion}>Tạo bản nhẹ V{nextV}</Btn>
                </div>
              )}
            </div>
          )}

          {tab === "refs" && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle"><ImageIcon size={12} /> Ảnh đính kèm theo thứ tự</div>
                <ol className="space-y-1.5">
                  {clip.refs.map((r, i) => (
                    <li key={r} className="surface flex items-center gap-3 rounded-lg p-2">
                      <span className="w-4 text-center text-xs tabular-nums text-subtle">{i + 1}</span>
                      <Poster name={r} ratio="1:1" className="w-9" />
                      <span className="flex-1 truncate font-mono text-[12.5px]">{r}</span>
                      {r.startsWith("KhungCuoi") && <Badge tone="info" dot={false}>Ảnh đầu</Badge>}
                    </li>
                  ))}
                </ol>
              </div>
              {clip.audio.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle"><Music2 size={12} /> Audio tham chiếu</div>
                  <ul className="space-y-1.5">
                    {clip.audio.map((a) => (
                      <li key={a} className="surface flex items-center gap-3 rounded-lg p-2.5"><Music2 size={14} className="text-accent" /><span className="font-mono text-[12.5px]">{a}</span></li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="text-xs text-subtle">Khối REFERENCES tự sinh từ danh sách này. Dùng ảnh địa điểm nào thì đính kèm đúng ảnh đó, không thừa không thiếu.</p>
            </div>
          )}

          {tab === "send" && (
            <div className="space-y-3">
              <div className="surface space-y-3 rounded-xl p-4 text-[13px]">
                <div className="flex justify-between"><span className="text-muted">Chế độ</span><span>Omni reference</span></div>
                <div className="flex justify-between"><span className="text-muted">Model</span><span>{ARK_MODELS["2.5"].label}</span></div>
                <div className="flex justify-between"><span className="text-muted">Thời lượng</span><span>{clip.dur}s</span></div>
                <div className="flex justify-between"><span className="text-muted">Ký tự</span><span className={over ? "text-err" : ""}>{fmt(total)}</span></div>
                <div className="flex items-center justify-between border-t border-line pt-3"><span className="flex items-center gap-1.5 text-muted"><Wallet size={13} /> Ước tính</span><span className="font-semibold tabular-nums">~{usd(costOf("2.5", "720p", project.ratio, clip.dur))}</span></div>
              </div>

              <ul className="space-y-1.5 text-[13px]">
                {[
                  { ok: !over, t: "Trong giới hạn ký tự" },
                  { ok: errors.length === 0, t: "Không còn lỗi ERROR" },
                  { ok: !parentLocked, t: parent ? `Khung cuối thật ${parent.id} đã xác nhận` : "Không phụ thuộc clip khác" },
                ].map((c) => (
                  <li key={c.t} className="flex items-center gap-2.5">
                    <span className={`flex h-5 w-5 items-center justify-center rounded-full ${c.ok ? "bg-ok/15 text-ok" : "bg-err/15 text-err"}`}>{c.ok ? <CircleCheck size={13} /> : <AlertOctagon size={12} />}</span>
                    <span className={c.ok ? "text-muted" : ""}>{c.t}</span>
                  </li>
                ))}
              </ul>
              <Btn variant="primary" disabled={!canSend || clip.status === "Đang chạy"} icon={Send} className="w-full" onClick={() => send()}>{clip.status === "Đang chạy" ? "Đang chạy…" : "Gửi clip lên API"}</Btn>
              {!canSend && <p className="text-xs text-subtle">Chặn gửi khi còn lỗi ERROR. Cảnh báo W cho phép bỏ qua có ghi lý do.</p>}
            </div>
          )}
        </div>
      </aside>}

      <VideoDialog open={watch} onClose={() => setWatch(false)} src={videoOf(clip.id) ?? ""} title={`Video ${clip.id}`} />

      {saving && (
        <div className="overlay-in fixed inset-0 z-[80] flex items-start justify-center bg-[rgb(10_12_24/0.45)] px-4 pt-[14vh] backdrop-blur-sm" onMouseDown={() => setSaving(false)}>
          <div className="palette-in w-full max-w-[520px] rounded-2xl border border-line-strong bg-surface p-5 shadow-[0_40px_90px_-30px_rgb(10_12_24/0.6)]" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Lưu phiên bản prompt">
            <h3 className="text-[16px] font-semibold">Lưu phiên bản V{nextV} của {clip.id}</h3>
            <p className="mt-1 text-[13px] text-muted">Phiên bản cũ được giữ nguyên, không bị ghi đè.</p>

            <div className="mt-4">
              <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-subtle">Khối đã đổi so với V{latest?.v}</div>
              <div className="flex flex-wrap gap-1.5">{dirty.map((k) => <Badge key={k} tone="warn" dot={false}>{k}</Badge>)}</div>
            </div>

            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] font-medium">Triệu chứng đang sửa (tùy chọn)</span>
              <select value={symptom} onChange={(e) => setSymptom(e.target.value)} className="h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-[13.5px] outline-none focus:border-accent">
                <option value="">Không chọn</option>
                {SYMPTOMS.map((x) => <option key={x}>{x}</option>)}
              </select>
            </label>

            {dirty.length > 1 && !multiOk && (
              <div className="mt-3 flex gap-2 rounded-lg border border-warn/30 bg-warn/5 p-3 text-[12.5px] text-muted">
                <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
                <span>Đang đổi {dirty.length} khối cùng lúc. Với lỗi hình ảnh nên chỉ đổi một khối mỗi lần để biết khối nào gây ra thay đổi. Riêng lỗi kiểm duyệt thì được đổi cả bộ.</span>
              </div>
            )}

            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] font-medium">Lý do sửa</span>
              <textarea
                autoFocus
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Ví dụ: Đổi thoại S2 sang hóa đơn viện phí để tránh bị chặn."
                className="w-full resize-none rounded-lg border border-line-strong bg-surface-2 p-3 text-[13.5px] outline-none placeholder:text-subtle focus:border-accent"
              />
            </label>

            <div className="mt-5 flex justify-end gap-2">
              <Btn onClick={() => setSaving(false)}>Hủy</Btn>
              <Btn variant="primary" icon={Save} onClick={confirmSave}>Lưu V{nextV}</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
