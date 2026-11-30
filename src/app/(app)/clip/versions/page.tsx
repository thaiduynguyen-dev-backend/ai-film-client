"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle, Check, ChevronDown, CircleDot, Copy, Download, GitCompareArrows, History, RotateCcw, Star,
} from "lucide-react";
import { Badge, Bar, Btn, Segmented, type Tone } from "@/components/ui";
import FrameThumb from "@/components/FrameThumb";
import { useToast } from "@/components/Toast";
import { BLOCKS } from "@/lib/domain";
import {
  MULTI_BLOCK_OK, PROMPT_LIMIT, PROMPT_TARGET, changedBlocks, diffLines, fullText, totalChars,
  type Outcome, type PromptVersion,
} from "@/lib/prompts";
import { fmtT } from "@/lib/continuity";
import { shots as allShots, SIZE_CLASS_LABEL } from "@/lib/shots";
import { useProject } from "@/lib/store";
import { useClipParam } from "@/lib/useClip";

const outcomeTone: Record<Outcome, Tone> = {
  "Chưa gửi": "idle", "Chờ chạy": "idle", "Đang chạy": "info", "Thành công": "ok", "Bị chặn": "err", "Lỗi hình ảnh": "warn",
};
const dotCls: Record<Tone, string> = { ok: "bg-ok", warn: "bg-warn", err: "bg-err", info: "bg-accent", idle: "bg-subtle" };
const fmt = (n: number) => n.toLocaleString("vi-VN");

async function copyText(text: string, ok: () => void, fail: () => void) {
  try { await navigator.clipboard.writeText(text); ok(); } catch { fail(); }
}

/** Lấy đoạn prompt của shot n từ nội dung một phiên bản (đọc theo cấu trúc dòng) */
function fragmentsFromBlocks(b: Record<string, string>, n: number, total: number) {
  const spatial = (b["SPATIAL LOCK"] ?? "").split("\n").find((l) => l.startsWith(`S${n} |`));
  const timeline = (b["TIMELINE"] ?? "").split("\n").filter((l) => l.startsWith("["))[n - 1];
  const soundLines = (b["SOUND"] ?? "").split("\n").filter((l) => !/^No music/i.test(l));
  const sound = soundLines.slice(0, total)[n - 1];
  return { spatial, timeline, sound };
}

function PromptsInner() {
  const sp = useSearchParams();
  const toast = useToast();
  const { versions, saveVersion, setActive, frames } = useProject();

  const [clipId] = useClipParam();
  const list = versions[clipId] ?? [];
  const activeV = list.find((x) => x.active) ?? list[list.length - 1];

  const [pickMap, setPickMap] = useState<Record<string, number>>(sp.get("v") ? { [clipId]: Number(sp.get("v")) } : {});
  const pick = pickMap[clipId] ?? null;
  const setPick = (v: number) => setPickMap((m) => ({ ...m, [clipId]: v }));
  const sel: PromptVersion = list.find((x) => x.v === pick) ?? activeV;
  const prev = list.find((x) => x.v === sel.v - 1);

  const [tab, setTab] = useState<"full" | "shots" | "compare">(sp.get("shot") ? "shots" : "full");
  const [baseMap, setBaseMap] = useState<Record<string, number | undefined>>({});
  const baseV = baseMap[clipId] ?? null;
  const setBaseV = (v: number | undefined) => setBaseMap((m) => ({ ...m, [clipId]: v }));
  const [open, setOpen] = useState<Record<string, boolean>>({});

  const clipShots = allShots.filter((s) => s.clip === clipId);
  const chars = totalChars(sel.blocks);
  const over = chars > PROMPT_LIMIT;

  const base = list.find((x) => x.v === (baseV ?? sel.v - 1)) ?? list[0];
  const diffBlocks = useMemo(() => changedBlocks(base.blocks, sel.blocks), [base, sel]);
  const multiOk = sel.symptom === MULTI_BLOCK_OK;

  const pickVersion = (v: number) => { setPick(v); setBaseV(undefined); };
  const isOpen = (k: string) => open[k] ?? sel.changed.includes(k);

  const copyAll = () => copyText(fullText(sel.blocks), () => toast({ title: `Đã chép prompt ${sel.id}`, desc: `${fmt(chars)} ký tự, đủ 12 khối.`, tone: "info" }), () => toast({ title: "Không chép được", desc: "Trình duyệt chặn clipboard.", tone: "warn" }));
  const exportTxt = () => {
    const blob = new Blob([fullText(sel.blocks)], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${sel.id}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast({ title: `Đã xuất ${sel.id}.txt`, tone: "info" });
  };
  const restore = () => {
    const nv = saveVersion(clipId, sel.blocks, `Khôi phục từ ${sel.id}.`);
    setPick(nv.v);
    toast({ title: `Đã tạo ${nv.id} từ ${sel.id}`, desc: "Bản cũ vẫn được giữ nguyên.", tone: "info" });
  };

  return (
    <div className="grid h-[calc(100vh-104px)] grid-cols-[minmax(0,1fr)_330px]">
      {/* ===== Nội dung ===== */}
      <section className="min-h-0 min-w-0 overflow-y-auto">
        <div className="mx-auto max-w-[980px] px-7 py-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-mono text-[22px] font-semibold tracking-tight">{clipId}</h1>
            <Badge tone="info">{sel.id}</Badge>
            {sel.active && <Badge tone="ok"><Star size={10} className="mr-0.5 inline" /> Đang dùng</Badge>}
            <div className="ml-auto flex gap-2">
              <Btn size="sm" icon={Copy} onClick={copyAll}>Sao chép</Btn>
              <Btn size="sm" icon={Download} onClick={exportTxt}>Xuất .txt</Btn>
              <Btn size="sm" variant="primary" icon={RotateCcw} onClick={restore}>Tạo bản mới từ {sel.id}</Btn>
            </div>
          </div>

          {/* Dòng thời gian phiên bản */}
          <div className="surface mt-5 rounded-xl p-4">
            <div className="mb-3 flex items-center gap-2 text-[13px] font-medium"><History size={14} className="text-subtle" /> Lịch sử phiên bản</div>
            <ol className="flex items-start gap-0 overflow-x-auto pb-1">
              {list.map((x, i) => (
                <li key={x.v} className="flex items-start">
                  <button
                    onClick={() => pickVersion(x.v)}
                    className={`group w-[150px] shrink-0 rounded-xl border p-3 text-left transition ${x.v === sel.v ? "border-accent bg-accent/10" : "border-line hover:border-line-strong hover:bg-surface-2"}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-mono text-[13px] font-bold"><span className={`h-2 w-2 rounded-full ${dotCls[outcomeTone[x.outcome]]}`} />V{x.v}</span>
                      {x.active && <Star size={12} className="fill-accent text-accent" />}
                    </div>
                    <div className="mt-1 text-[11px] text-subtle">{x.createdAt} · {x.author}</div>
                    <div className="mt-1.5"><Badge tone={outcomeTone[x.outcome]}>{x.outcome}</Badge></div>
                    <div className="mt-1.5 text-[10.5px] text-muted">{x.changed.length ? `đổi ${x.changed.length} khối` : "bản đầu"}</div>
                  </button>
                  {i < list.length - 1 && <div className="mt-8 h-0.5 w-6 shrink-0 bg-line-strong" />}
                </li>
              ))}
            </ol>
          </div>

          <div className="mb-4 mt-6 flex items-center justify-between">
            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: "full", label: "Prompt đầy đủ", count: BLOCKS.length },
                { value: "shots", label: "Theo shot", count: clipShots.length },
                { value: "compare", label: "So sánh" },
              ]}
            />
            {tab === "full" && <span className="text-xs text-subtle">Chỉ đọc. Sửa trong tab Prompt của trình soạn, rồi lưu phiên bản.</span>}
          </div>

          {/* ===== Prompt đầy đủ ===== */}
          {tab === "full" && (
            <div>
              <div className="surface rounded-xl p-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-[13px] font-medium">Độ dài</span>
                  <span className={`font-mono text-sm tabular-nums ${over ? "text-err" : chars > PROMPT_TARGET ? "text-warn" : ""}`}>{fmt(chars)} <span className="text-subtle">/ {fmt(PROMPT_LIMIT)}</span></span>
                </div>
                <div className="mt-2"><Bar value={(chars / PROMPT_LIMIT) * 100} tone={over ? "err" : chars > PROMPT_TARGET ? "warn" : "info"} /></div>
              </div>

              <div className="surface mt-4 divide-y divide-line overflow-hidden rounded-xl">
                {BLOCKS.map((k, i) => {
                  const text = sel.blocks[k] ?? "";
                  const changed = sel.changed.includes(k);
                  const o = isOpen(k);
                  return (
                    <div key={k}>
                      <button onClick={() => setOpen((s) => ({ ...s, [k]: !o }))} className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${o ? "bg-surface-2/70" : "hover:bg-surface-2/50"}`}>
                        <span className="w-5 text-xs tabular-nums text-subtle">{i + 1}</span>
                        <span className="flex-1 text-[13.5px] font-medium">{k}</span>
                        {changed && <Badge tone="warn" dot={false}>đã đổi so với V{sel.v - 1}</Badge>}
                        <span className="font-mono text-xs tabular-nums text-muted">{fmt(text.length)}</span>
                        <ChevronDown size={15} className={`text-subtle transition ${o ? "rotate-180" : ""}`} />
                      </button>
                      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${o ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                        <div className="overflow-hidden">
                          <div className="relative bg-surface-2/40 px-4 pb-4 pt-1">
                            <pre className="whitespace-pre-wrap rounded-lg border border-line bg-bg/60 p-3.5 font-mono text-[12px] leading-[1.75] text-fg/90">{text || "(trống)"}</pre>
                            <button
                              onClick={() => copyText(text, () => toast({ title: `Đã chép khối ${k}`, tone: "info" }), () => {})}
                              className="absolute right-6 top-3 rounded-md p-1.5 text-subtle transition hover:bg-surface-3 hover:text-fg"
                              aria-label={`Chép khối ${k}`}
                            ><Copy size={13} /></button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== Theo shot ===== */}
          {tab === "shots" && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-line bg-surface px-4 py-3 text-[12.5px] text-muted">
                <CircleDot size={14} className="mt-0.5 shrink-0 text-accent" />
                <span>Prompt thật chỉ có ở cấp <b className="text-fg">clip</b>. Ở đây là các đoạn của từng shot trích từ SPATIAL LOCK, TIMELINE và SOUND của {sel.id}, để đọc và sao chép riêng.</span>
              </div>
              {clipShots.map((s, i) => {
                const f = fragmentsFromBlocks(sel.blocks, s.n, clipShots.length);
                const fp = prev ? fragmentsFromBlocks(prev.blocks, s.n, clipShots.length) : undefined;
                const changed = fp && (fp.spatial !== f.spatial || fp.timeline !== f.timeline || fp.sound !== f.sound);
                const text = [f.spatial, f.timeline, f.sound].filter(Boolean).join("\n");
                const endFrame = frames.find((x) => x.id === `${s.id}-e`);
                const rows: [string, string | undefined][] = [["SPATIAL LOCK", f.spatial], ["TIMELINE", f.timeline], ["SOUND", f.sound]];
                return (
                  <article key={s.id} className="surface reveal rounded-xl p-4" style={{ "--i": i } as React.CSSProperties}>
                    <header className="flex flex-wrap items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/12 text-[14px] font-bold text-accent">S{s.n}</span>
                      <div>
                        <div className="text-[13.5px] font-semibold">{s.size} · {s.station}</div>
                        <div className="font-mono text-[11px] text-subtle">{fmtT(s.start)} – {fmtT(s.end)} · lớp {SIZE_CLASS_LABEL[s.sizeClass]}</div>
                      </div>
                      {changed && <Badge tone="warn" dot={false}>đã đổi so với V{sel.v - 1}</Badge>}
                      <span className="ml-auto font-mono text-[11px] text-subtle">{fmt(text.length)} ký tự</span>
                      <Btn size="sm" variant="ghost" icon={Copy} onClick={() => copyText(text, () => toast({ title: `Đã chép prompt shot ${s.id}`, tone: "info" }), () => {})}>Chép</Btn>
                    </header>
                    <div className="mt-3 flex gap-4">
                      {endFrame && <div className="hidden w-[52px] shrink-0 sm:block"><FrameThumb frame={endFrame} showMeta={false} /></div>}
                      <div className="min-w-0 flex-1 space-y-2">
                        {rows.map(([name, line]) => (
                          <div key={name}>
                            <div className="mb-1 text-[10.5px] font-medium uppercase tracking-wider text-subtle">{name}</div>
                            <pre className="whitespace-pre-wrap rounded-lg border border-line bg-surface-2/60 p-2.5 font-mono text-[11.5px] leading-[1.7]">{line ?? "(không tìm thấy đoạn này trong phiên bản)"}</pre>
                          </div>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* ===== So sánh ===== */}
          {tab === "compare" && (
            <div className="space-y-4">
              <div className="surface flex flex-wrap items-center gap-3 rounded-xl p-4">
                <GitCompareArrows size={16} className="text-accent" />
                <span className="text-[13px] text-muted">So</span>
                <select
                  value={base.v}
                  onChange={(e) => setBaseV(Number(e.target.value))}
                  className="h-8 rounded-lg border border-line-strong bg-surface-2 px-2 text-[13px] font-medium outline-none focus:border-accent"
                >
                  {list.filter((x) => x.v !== sel.v).map((x) => <option key={x.v} value={x.v}>V{x.v} · {x.outcome}</option>)}
                </select>
                <span className="text-[13px] text-muted">với</span>
                <Badge tone="info">{sel.id}</Badge>
                <span className="ml-auto text-xs text-subtle">{diffBlocks.length} khối khác nhau</span>
              </div>

              {list.length < 2 ? (
                <div className="surface rounded-xl p-8 text-center text-muted">Clip này mới có một phiên bản nên chưa có gì để so sánh.</div>
              ) : (
                <>
                  <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[13px] ${diffBlocks.length > 1 && !multiOk ? "border-warn/30 bg-warn/5" : "border-ok/25 bg-ok/5"}`}>
                    {diffBlocks.length > 1 && !multiOk ? <AlertTriangle size={15} className="mt-0.5 shrink-0 text-warn" /> : <Check size={15} className="mt-0.5 shrink-0 text-ok" />}
                    <div>
                      <div className="font-medium">
                        {diffBlocks.length === 0 ? "Hai phiên bản giống hệt nhau." : diffBlocks.length === 1 ? "Chỉ đổi một khối: đúng luật sửa một thứ mỗi lần." : multiOk ? `Đổi ${diffBlocks.length} khối cùng lúc: hợp lệ vì đây là lỗi kiểm duyệt.` : `Đổi ${diffBlocks.length} khối cùng lúc.`}
                      </div>
                      {diffBlocks.length > 1 && !multiOk && <div className="mt-0.5 text-muted">Với lỗi hình ảnh, skill dựng phim khuyến nghị mỗi lần chỉ đổi một khối để biết khối nào gây ra thay đổi. Riêng lỗi kiểm duyệt thì áp cả bộ nhẹ cùng lúc.</div>}
                      <div className="mt-2 flex flex-wrap gap-1.5">{diffBlocks.map((k) => <Badge key={k} tone="warn" dot={false}>{k}</Badge>)}</div>
                    </div>
                  </div>

                  {diffBlocks.map((k) => {
                    const rows = diffLines(base.blocks[k] ?? "", sel.blocks[k] ?? "");
                    return (
                      <div key={k} className="surface overflow-hidden rounded-xl">
                        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                          <span className="text-[13.5px] font-semibold">{k}</span>
                          <span className="font-mono text-[11px] text-subtle">V{base.v} {fmt((base.blocks[k] ?? "").length)} → {sel.id} {fmt((sel.blocks[k] ?? "").length)} ký tự</span>
                        </div>
                        <div className="font-mono text-[12px] leading-[1.7]">
                          {rows.map((r, i) => (
                            <div key={i} className={`flex gap-3 px-4 py-0.5 ${r.type === "add" ? "bg-ok/10 text-fg" : r.type === "del" ? "bg-err/10 text-fg" : "text-subtle"}`}>
                              <span className={`w-3 shrink-0 select-none ${r.type === "add" ? "text-ok" : r.type === "del" ? "text-err" : ""}`}>{r.type === "add" ? "+" : r.type === "del" ? "−" : " "}</span>
                              <span className={`whitespace-pre-wrap ${r.type === "del" ? "line-through decoration-err/40" : ""}`}>{r.text || " "}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  {diffBlocks.length > 0 && <p className="text-xs text-subtle">Không đổi: {BLOCKS.filter((k) => !diffBlocks.includes(k)).join(", ") || "—"}.</p>}
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ===== Chi tiết phiên bản ===== */}
      <aside className="min-h-0 space-y-4 overflow-y-auto border-l border-line bg-surface/40 p-4">
        <div className="surface rounded-xl p-4">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[18px] font-bold">{sel.id}</span>
            <Badge tone={outcomeTone[sel.outcome]}>{sel.outcome}</Badge>
          </div>
          <dl className="mt-3 space-y-2.5 text-[13px]">
            <div className="flex justify-between"><dt className="text-muted">Tạo lúc</dt><dd>{sel.createdAt}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Người tạo</dt><dd>{sel.author}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Ký tự</dt><dd className={`font-mono tabular-nums ${over ? "text-err" : ""}`}>{fmt(chars)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Bộ kiểm</dt><dd>{sel.checks.errors} lỗi · {sel.checks.warns} cảnh báo</dd></div>
            <div className="flex items-start justify-between gap-3"><dt className="shrink-0 text-muted">Task API</dt>
              <dd className="text-right">{sel.taskId ? <Link href="/queue" className="break-all font-mono text-[11px] text-accent hover:underline">{sel.taskId}</Link> : <span className="text-subtle">chưa gửi</span>}</dd></div>
          </dl>
          <div className="mt-4 flex gap-2">
            <Btn size="sm" className="flex-1" disabled={sel.active} icon={Star} onClick={() => { setActive(clipId, sel.v); toast({ title: `${sel.id} là bản đang dùng`, desc: "Ghép tập sẽ lấy video của phiên bản này." }); }}>
              {sel.active ? "Đang dùng" : "Đặt làm bản đang dùng"}
            </Btn>
          </div>
        </div>

        <div className="surface rounded-xl p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-subtle">Lý do sửa</div>
          <p className="mt-1.5 text-[13px] leading-relaxed">{sel.note}</p>
          {sel.symptom && <div className="mt-3"><div className="text-[11px] font-medium uppercase tracking-wider text-subtle">Triệu chứng</div><p className="mt-1 text-[13px] text-muted">{sel.symptom}</p></div>}
          <div className="mt-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-subtle">Khối đã đổi</div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {sel.changed.length ? sel.changed.map((k) => <Badge key={k} tone="warn" dot={false}>{k}</Badge>) : <span className="text-[12.5px] text-subtle">Bản đầu tiên</span>}
            </div>
          </div>
        </div>

        <div className="surface rounded-xl p-4">
          <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">Quy tắc lưu phiên bản</div>
          <ul className="space-y-2 text-[12.5px] text-muted">
            <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />Mỗi lần gửi API gắn với đúng một phiên bản, không ghi đè bản cũ.</li>
            <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />Lỗi hình ảnh: chỉ đổi một khối mỗi lần. Lỗi kiểm duyệt: được đổi cả bộ.</li>
            <li className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />Bản đang dùng là bản được ghép vào phim.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
}

/** Chưa có phiên bản prompt nào của clip: hiện hướng dẫn thay vì giả vờ có lịch sử. */
function PromptsGate() {
  const { versions } = useProject();
  const [clipId] = useClipParam();
  if ((versions[clipId] ?? []).length === 0) {
    return (
      <div className="mx-auto flex min-h-[55vh] w-full max-w-[560px] flex-col items-center justify-center px-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><History size={26} /></div>
        <h2 className="mt-5 text-[20px] font-semibold tracking-tight">{clipId || "Clip"} chưa có phiên bản prompt nào</h2>
        <p className="mt-2 text-[14px] text-muted">
          Phiên bản được tạo khi bạn soạn prompt ở tab Soạn rồi bấm Lưu phiên bản. Mỗi lần gửi API gắn với đúng một phiên bản, bản cũ luôn được giữ.
        </p>
        <Link href={`/clip/edit${clipId ? `?clip=${clipId}` : ""}`} className="mt-5"><Btn variant="primary">Mở tab Soạn</Btn></Link>
      </div>
    );
  }
  return <PromptsInner />;
}

export default function PromptsPage() {
  return (
    <Suspense fallback={null}>
      <PromptsGate />
    </Suspense>
  );
}
