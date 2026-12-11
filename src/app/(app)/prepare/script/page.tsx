"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  AlertOctagon, AlertTriangle, ArrowRight, Check, ClipboardPaste, FileText, FileUp, Hand, Plus, Loader2, MessageSquareQuote, Sparkles, X,
} from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Poster } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/ConfirmDialog";
import { NO_SKILL, importScript, useImportedScript, useSkills, type ImportRequest } from "@/lib/scriptImport";
import { useWorkspace } from "@/lib/workspace";
import { useAssetUrl } from "@/lib/assetImages";

const beatNo = (id: string) => Number(id.replace(/\D/g, "")) || 0;
/** "beat 1–2" hoặc "beat 3" từ danh sách mã beat */
const beatRange = (ids: string[]) => {
  const n = ids.map(beatNo);
  return n.length > 1 ? `beat ${n[0]}–${n[n.length - 1]}` : `beat ${n[0]}`;
};

const SAMPLE_TEXT = `=== TẬP 1: Tiêu đề tập ===
[META]
kieu_mo_tap_sau: LIEN_MACH
tham_chieu_khung_cuoi: CO
gia_dinh: khong
...`;

/** Ảnh tài sản đã có thì hiện ảnh thật, chưa có thì hiện ô màu giữ chỗ */
function AssetThumb({ name, imageKey }: { name: string; imageKey?: string }) {
  const url = useAssetUrl(imageKey);
  if (!imageKey) return <Poster name={name} className="w-12" ratio="1:1" />;
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={name} className="h-12 w-12 shrink-0 rounded-lg object-cover" /> : <div className="shimmer h-12 w-12 shrink-0 rounded-lg bg-surface-3" aria-label="Đang tải ảnh" />;
}

export default function Script() {
  const toast = useToast();
  const ask = useConfirm();
  const router = useRouter();
  const { project, episode } = useWorkspace();
  const { stored, save, setAnswer, setAckErrors, clear } = useImportedScript();
  const [busy, setBusy] = useState<"" | "kbtap" | "xlsx" | "text">("");
  const [error, setError] = useState("");
  const [pasting, setPasting] = useState(false);
  // File xlsx vừa chọn, giữ lại để đổi tập trong file mà không bắt chọn lại
  const [lastFile, setLastFile] = useState<{ file: File; kind: "kbtap" | "xlsx" } | null>(null);
  const skills = useSkills();
  const skillInput = useRef<HTMLInputElement>(null);
  const mdInput = useRef<HTMLInputElement>(null);
  const xlsxInput = useRef<HTMLInputElement>(null);

  const data = stored?.data ?? null;
  const answers = stored?.answers ?? {};
  const skewed = !!data && !!data.fileSkill && !!data.toolSkill && data.fileSkill !== data.toolSkill;
  const ack = !!stored?.ackErrors;
  const left = data ? data.questions.filter((q) => !(answers[String(q.id)] ?? "").trim()).length : 0;

  const run = async (req: ImportRequest, label: string) => {
    setBusy(req.kind);
    setError("");
    try {
      const d = await importScript({ ...req, skill: skills.skill || undefined });
      save(d, label);
      const e = d.check.errors;
      toast({
        title: `Đã đọc tập ${d.tap}${d.title ? `: ${d.title}` : ""}`,
        desc: `${d.beats.length} beat · ${e} lỗi E · ${d.check.warnings} cảnh báo`,
        tone: e ? "warn" : "success",
      });
      return true;
    } catch (err) {
      setError((err as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  };

  const onFile = (kind: "kbtap" | "xlsx") => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // cho phép chọn lại đúng file đó lần sau
    if (!file) return;
    setLastFile({ file, kind });
    await run({ kind, file }, file.name);
  };

  // xlsx có nhiều tập: đổi tập thì đọc lại đúng file đã chọn
  const switchTap = async (tap: number) => {
    if (!lastFile) return;
    await run({ kind: lastFile.kind, file: lastFile.file, tap }, lastFile.file.name);
  };

  const addSkill = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      let id: string;
      try { id = await skills.add(file); } catch (err) {
        if (!(err as { exists?: boolean }).exists || !(await ask({ title: "Ghi đè skill?", desc: (err as Error).message, tone: "warn", confirmLabel: "Ghi đè" }))) throw err;
        id = await skills.add(file, true);
      }
      toast({ title: "Đã thêm skill", desc: `${id} đã sẵn sàng và đang được chọn cho dự án này.`, tone: "success" });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const checkItems = data?.check.items ?? [];

  return (
    <Page>
      <PageHeader icon={FileText} help="tab.script"
        eyebrow="Bước 1 · Nhập và kiểm"
        title="Nhập kịch bản"
        desc="Nhập file xlsx do skill dựng phim ver 35 xuất. Tool đọc các tab Prompt video, Ảnh, Voice, kiểm prompt bằng bộ kiểm của skill và liệt kê những chỗ cần người xác nhận."
        tag={
          data ? (
            <>
              <Badge tone={data.check.errors ? "err" : "ok"}>{data.check.errors} lỗi E</Badge>
              {data.check.warnings > 0 && <Badge tone="warn">{data.check.warnings} cảnh báo</Badge>}
            </>
          ) : undefined
        }
        actions={
          <>
            <Btn variant="primary" icon={busy === "xlsx" ? Loader2 : FileUp} disabled={!!busy} onClick={() => xlsxInput.current?.click()}>{busy === "xlsx" ? "Đang đọc…" : "Nhập xlsx"}</Btn>
            <Btn icon={busy === "kbtap" ? Loader2 : FileText} disabled={!!busy} onClick={() => mdInput.current?.click()}>{busy === "kbtap" ? "Đang đọc…" : "Nhập .md"}</Btn>
            <input ref={mdInput} type="file" accept=".md,.txt,text/markdown,text/plain" hidden onChange={onFile("kbtap")} />
            <input ref={xlsxInput} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={onFile("xlsx")} />
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2.5 text-[13px]">
        <span className="text-muted">Skill dựng phim</span>
        <select
          value={skills.skill}
          onChange={(e) => skills.pick(e.target.value)}
          disabled={!!busy}
          aria-label="Chọn skill dựng phim"
          className="h-8 rounded-lg border border-line-strong bg-surface px-2 text-[13px] text-fg outline-none focus:border-accent"
        >
          {skills.list.map((s) => <option key={s.id} value={s.id}>{s.name}{s.version && !s.name.includes(s.version.replace("ver ", "")) ? ` (${s.version})` : ""}</option>)}
          <option value={NO_SKILL}>Không kiểm theo skill</option>
        </select>
        <button onClick={() => skillInput.current?.click()} disabled={!!busy} className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[12.5px] text-muted transition hover:bg-black/5 hover:text-accent"><Plus size={13} /> Thêm skill (.skill)</button>
        <input ref={skillInput} type="file" accept=".skill,.zip" hidden onChange={addSkill} />
        <span className="text-[12px] text-subtle">{skills.skill === NO_SKILL ? "Chỉ đọc file, không chạy bộ kiểm prompt của skill nên sẽ không có cảnh báo lỗi E. Dùng khi file không khớp skill." : "Mỗi dự án nhớ skill riêng. File xlsx phải do đúng skill này tạo ra."}</span>
      </div>

      {error && (
        <div role="alert" className="shake no-reveal mb-5 flex items-start gap-2.5 rounded-xl border border-err/30 bg-err/5 px-4 py-3 text-[13.5px]">
          <AlertOctagon size={17} className="mt-0.5 shrink-0 text-err" />
          <div className="flex-1"><span className="font-medium text-err">Không nhập được.</span> {error}</div>
          <button onClick={() => setError("")} aria-label="Đóng" className="rounded-md p-1 text-subtle hover:text-fg"><X size={15} /></button>
        </div>
      )}

      {stored && data ? (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-ok/25 bg-ok/5 px-4 py-2.5 text-[13px]">
          <Check size={15} className="text-ok" />
          <span>Đang xem tập <b>T{data.tap}</b>{data.title ? ` "${data.title}"` : ""} từ <span className="font-mono text-[12px]">{stored.label}</span></span>
          {data.taps.length > 1 && (
            <label className="flex items-center gap-2 text-muted">
              Tập trong file
              <select
                value={data.tap}
                onChange={(e) => switchTap(Number(e.target.value))}
                disabled={!!busy || !lastFile}
                className="h-8 rounded-lg border border-line-strong bg-surface px-2 text-[13px] text-fg outline-none focus:border-accent"
              >
                {data.taps.map((t) => <option key={t} value={t}>T{t}</option>)}
              </select>
            </label>
          )}
          <button onClick={() => { clear(); setError(""); }} className="ml-auto text-xs text-subtle underline-offset-2 hover:text-accent hover:underline">Xóa kịch bản đã nhập</button>
        </div>
      ) : (
        <div className="surface mb-5 flex flex-col items-center rounded-2xl px-8 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><FileUp size={26} /></div>
          <h2 className="mt-5 text-[20px] font-semibold tracking-tight">Chưa nhập kịch bản cho {project.name} · Tập {episode}</h2>
          <p className="mt-2 max-w-[520px] text-[14px] text-muted">
            Nhập file xlsx do skill dựng phim ver 35 xuất (có tab <span className="font-mono text-[12.5px]">Prompt video T{"{N}"}</span>). Tool đọc prompt từng clip, ảnh và giọng, kiểm bằng bộ kiểm của skill, rồi liệt kê tài sản cần ảnh và các lỗi cần sửa.
          </p>
          <p className="mt-2 max-w-[520px] text-[13px] text-subtle">
            File <b>.md</b> (ví dụ kịch bản do Agent viết) cũng nhập được: tool đọc nhân vật, đạo cụ, bối cảnh, giọng và các cảnh (tiêu đề <span className="font-mono text-[12px]">Cảnh N</span>). File .md không có prompt clip và không qua bộ kiểm của skill; tạo clip ở Canvas.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Btn variant="primary" icon={FileUp} disabled={!!busy} onClick={() => xlsxInput.current?.click()}>Nhập xlsx</Btn>
            <Btn icon={FileText} disabled={!!busy} onClick={() => mdInput.current?.click()}>Nhập .md</Btn>
          </div>
        </div>
      )}

      {data && (
      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card title={`META của tập T${data.tap}`} desc="Các trường bên dựng sử dụng">
            <div className="grid gap-px bg-line sm:grid-cols-2">
              {Object.entries(data.meta).map(([k, v]) => (
                <div key={k} className="min-w-0 bg-surface px-5 py-3.5">
                  <div className="font-mono text-[11px] text-subtle">{k}</div>
                  <div className="mt-1 break-words text-[13.5px] font-medium">{v || "—"}</div>
                </div>
              ))}
            </div>
          </Card>

          {checkItems.length > 0 && (
            <Card title="Kết quả kiểm" desc="E là lỗi phải sửa trước khi dựng, W là cảnh báo cần đọc và quyết" right={<Badge tone={data.check.errors ? "err" : "warn"}>{data.check.errors} E · {data.check.warnings} W</Badge>}>
              {skewed && data.check.errors > 0 && (
                <div className="mx-5 mb-3 rounded-lg border border-warn/30 bg-warn/10 px-4 py-3 text-[13px] leading-relaxed text-warn">
                  <b className="font-semibold">File này do skill kịch bản bản {data.fileSkill} ghi{data.fileCheck ? `, tự kiểm trong file: ${data.fileCheck}` : ""}.</b>{" "}
                  Tool đang kiểm bằng bản {data.toolSkill}, nên các mã hoặc quy tắc mới hơn bị báo lỗi (ví dụ mã thoại không có trong 8 mã của bản {data.toolSkill}). Nếu bạn tin kết quả của bản {data.fileSkill}, có thể bấm “Vẫn tiếp tục”. Muốn kiểm đúng thì cập nhật bộ skill của tool lên bản {data.fileSkill}.
                  <div className="mt-2">
                    <Btn size="sm" variant={ack ? "ghost" : "secondary"} onClick={() => setAckErrors(!ack)}>{ack ? "Bỏ chọn vẫn tiếp tục" : "Vẫn tiếp tục dù có lỗi"}</Btn>
                  </div>
                </div>
              )}
              <ul className="divide-y divide-line">
                {[...checkItems].sort((a, b) => (a.level === b.level ? 0 : a.level === "E" ? -1 : 1)).map((it, i) => (
                  <li key={i} className="flex items-start gap-3 px-5 py-3 text-[13.5px]">
                    {it.level === "E" ? <AlertOctagon size={16} className="mt-0.5 shrink-0 text-err" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warn" />}
                    <div className="min-w-0 flex-1">
                      <div>{it.msg}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-subtle">{it.where}</div>
                    </div>
                    <Badge tone={it.level === "E" ? "err" : "warn"}>{it.code}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Beat và gợi ý gộp clip" right={<Badge tone="info">Kiểu kết cuối tập: {data.kieu_ket}</Badge>}>
            <ol className="px-5 pb-5">
              {data.beats.map((b, i) => (
                <li key={b.id} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < data.beats.length - 1 && <span className="absolute left-[15px] top-8 bottom-0 w-px bg-line-strong" />}
                  <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-2 text-xs font-semibold text-muted">{beatNo(b.id)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-medium">{b.text || "(beat chỉ có thoại)"}</span>
                      {b.contact && <Badge tone="warn"><Hand size={11} className="inline" /> Chạm người: cần bản nhẹ</Badge>}
                      {b.clip && <span className="ml-auto font-mono text-[11px] text-subtle">→ {b.clip}</span>}
                    </div>
                    {b.dialogs.filter((d) => d.quote).map((d, k) => (
                      <div key={k} className="mt-2 flex w-fit max-w-full items-start gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[13px] ring-1 ring-inset ring-line">
                        <MessageSquareQuote size={14} className="mt-0.5 shrink-0 text-accent" />
                        <span><span className="text-muted">{d.speaker}:</span> “{d.quote}”</span>
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex items-start gap-2 border-t border-line bg-surface-2/50 px-5 py-3 text-[13px] text-muted">
              <Sparkles size={15} className="mt-0.5 shrink-0 text-accent" />
              <span>
                Gợi ý (ước tính, không phải số giây chốt):{" "}
                {data.clips.map((c) => `gộp ${beatRange(c.beats)} thành ${c.clip} (${Math.round(c.seconds)} giây)`).join("; ")}.
              </span>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Tài sản của tập" right={(() => { const miss = data.assets.filter((a) => !stored?.assetImages?.[a.name]).length; return miss ? <Badge tone="warn">{miss} chưa có ảnh</Badge> : <Badge tone="ok">Đủ ảnh</Badge>; })()}>
            {data.assets.length === 0 ? (
              <p className="px-5 pb-4 text-[13px] text-muted">Tập này không có tài sản nào.</p>
            ) : (
              <ul className="space-y-1 px-3 pb-3">
                {data.assets.map((a) => (
                  <li key={a.name} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2">
                    <AssetThumb name={a.name} imageKey={stored?.assetImages?.[a.name]?.key} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-[13px]">{a.name}</span>
                      {a.type && <span className="block text-[11px] text-subtle">{a.type}</span>}
                    </span>
                    {stored?.assetImages?.[a.name]
                      ? (stored.assetStatus[a.name] === "Đã duyệt" ? <Badge tone="ok">Đã duyệt</Badge> : <Badge tone="info">Có ảnh, chờ duyệt</Badge>)
                      : <Badge tone="warn">Chưa có ảnh</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="CẦN XÁC NHẬN" desc="Chưa trả lời hết thì dừng, không tự bịa" right={left ? <Badge tone="warn">{left} chưa trả lời</Badge> : <Badge tone="ok">Hoàn tất</Badge>}>
            {data.questions.length === 0 ? (
              <p className="px-5 pb-4 text-[13px] text-muted">Không có câu hỏi nào cần xác nhận.</p>
            ) : (
              <ul className="space-y-3 px-5 pb-4">
                {data.questions.map((q) => {
                  const a = answers[String(q.id)] ?? "";
                  const done = a.trim() !== "";
                  return (
                    <li key={q.id} className={`rounded-xl border p-3.5 transition-colors duration-500 ${done ? "border-ok/25 bg-ok/5" : "border-warn/30 bg-warn/5"}`}>
                      <div className="flex gap-2.5 text-[13.5px]">
                        <span key={String(done)} className={`pop mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${done ? "bg-ok text-bg" : "bg-warn text-bg"}`}>
                          {done ? <Check size={12} strokeWidth={3} /> : <AlertTriangle size={11} />}
                        </span>
                        <span>{q.q}</span>
                      </div>
                      <input
                        value={a}
                        placeholder="Nhập câu trả lời…"
                        onChange={(e) => setAnswer(q.id, e.target.value)}
                        className="mt-2.5 h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-[13.5px] outline-none placeholder:text-subtle focus:border-accent"
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="border-t border-line p-4">
              <Btn variant="primary" disabled={left > 0 || (data.check.errors > 0 && !(skewed && ack))} className="w-full" icon={ArrowRight} onClick={() => { toast({ title: "Đã qua cổng Nhập kịch bản", desc: "Chuyển sang bước Tài sản và duyệt ảnh." }); router.push("/prepare/assets"); }}>Qua cổng Nhập kịch bản</Btn>
              {data.check.errors > 0 && !(skewed && ack) && <p className="mt-2 text-center text-[12px] text-err">Còn {data.check.errors} lỗi E, {skewed ? "sửa kịch bản hoặc chọn “Vẫn tiếp tục” ở phần Kết quả kiểm." : "sửa kịch bản rồi nhập lại."}</p>}
              {data.check.errors > 0 && skewed && ack && <p className="mt-2 text-center text-[12px] text-warn">Đang bỏ qua {data.check.errors} lỗi E do lệch bản skill ({data.fileSkill} và {data.toolSkill}).</p>}
            </div>
          </Card>
        </div>
      </div>

      )}

      <PasteDialog
        open={pasting}
        busy={busy === "text"}
        onClose={() => setPasting(false)}
        onSubmit={async (text) => {
          const ok = await run({ kind: "text", text }, "văn bản đã dán");
          if (ok) setPasting(false);
        }}
        error={error}
      />
    </Page>
  );
}

/** Hộp dán văn bản kịch bản (copy từ file, Google Docs hoặc chat rồi dán vào). */
function PasteDialog({ open, busy, onClose, onSubmit, error }: {
  open: boolean; busy: boolean; onClose: () => void; onSubmit: (text: string) => void; error: string;
}) {
  const [text, setText] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open || typeof document === "undefined") return null;

  const fromClipboard = async () => {
    try { setText(await navigator.clipboard.readText()); } catch { /* trình duyệt chặn: người dùng dán tay bằng Ctrl+V */ }
  };

  return createPortal(
    <div className="overlay-in fixed inset-0 z-[80] flex items-start justify-center bg-[rgb(10_12_24/0.45)] px-4 pt-[8vh] backdrop-blur-sm" onMouseDown={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-label="Dán văn bản kịch bản"
        onMouseDown={(e) => e.stopPropagation()}
        className="palette-in w-full max-w-[720px] rounded-2xl border border-line-strong bg-surface p-5 shadow-[0_40px_90px_-30px_rgb(10_12_24/0.6)]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-semibold">Dán văn bản kịch bản</h3>
            <p className="mt-1 text-[13px] text-muted">Copy cả tập theo định dạng KB-TAP v1 rồi dán vào ô dưới. Bắt đầu bằng dòng <span className="font-mono text-[12px]">=== TẬP N: Tiêu đề ===</span>.</p>
          </div>
          <button onClick={onClose} disabled={busy} aria-label="Đóng" className="rounded-lg p-1.5 text-subtle transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
        </div>

        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && text.trim() && !busy) onSubmit(text); }}
          spellCheck={false}
          rows={16}
          placeholder={SAMPLE_TEXT}
          className="mt-4 w-full resize-y rounded-xl border border-line-strong bg-bg/60 p-3.5 font-mono text-[12.5px] leading-[1.65] outline-none placeholder:text-subtle focus:border-accent"
        />
        <div className="mt-1 flex items-center justify-between text-[11.5px] text-subtle">
          <span>{text.length.toLocaleString("vi-VN")} ký tự</span>
          <span>Ctrl + Enter để đọc</span>
        </div>

        {error && <p role="alert" className="mt-3 rounded-lg bg-err/5 px-3 py-2 text-[13px] text-err ring-1 ring-inset ring-err/25">{error}</p>}

        <div className="mt-4 flex items-center justify-between gap-2">
          <Btn size="sm" icon={ClipboardPaste} onClick={fromClipboard} disabled={busy}>Lấy từ clipboard</Btn>
          <div className="flex gap-2">
            <Btn onClick={onClose} disabled={busy}>Hủy</Btn>
            <Btn variant="primary" icon={busy ? Loader2 : FileUp} disabled={busy || !text.trim()} onClick={() => onSubmit(text)}>{busy ? "Đang đọc…" : "Đọc và kiểm"}</Btn>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
