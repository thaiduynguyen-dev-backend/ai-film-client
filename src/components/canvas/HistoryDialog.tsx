"use client";

import { Check, Download, History, Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import { ARK_MODELS } from "@/lib/ark";
import { downloadUrl } from "@/lib/download";
import { runState, type Run } from "@/lib/runs";

const usd = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const when = (t: number) => new Date(t).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });

/** Lịch sử các lần tạo hoặc thay video của một clip: xem lại, tải xuống, dùng lại bản cũ. Chỉ đóng bằng nút X hoặc Esc. */
export default function HistoryDialog({ clip, list, now, mock, onUse, onClose }: {
  clip: string;
  list: Run[];
  now: number;
  /** Video giả dùng chung cho các lần mô phỏng */
  mock: string;
  onUse: (runId: string) => void;
  onClose: () => void;
}) {
  const rows = [...list].reverse();
  const current = list[list.length - 1]?.id;
  const [sel, setSel] = useState<string>(current ?? "");
  const r = list.find((x) => x.id === sel);
  const url = r ? (r.real ? r.videoUrl : mock) : undefined;
  const ok = !!r && runState(r, now) === "succeeded";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-[3px]">
      <div role="dialog" aria-label={`Lịch sử ${clip}`} className="flex max-h-full w-[min(760px,100%)] flex-col rounded-2xl border border-line-strong bg-surface p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[14px] font-semibold"><History size={16} /> Lịch sử {clip} <span className="font-normal text-muted">· {list.length} lần</span></h3>
          <button onClick={onClose} aria-label="Đóng" className="grid h-7 w-7 place-items-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-fg"><X size={16} /></button>
        </div>
        <div className="grid min-h-0 flex-1 gap-3 sm:grid-cols-[1fr_240px]">
          <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">
            {rows.map((x) => {
              const st = runState(x, now);
              const on = x.id === sel;
              return (
                <li key={x.id}>
                  <button onClick={() => setSel(x.id)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-[12.5px] transition ${on ? "border-accent bg-accent/10" : "border-line hover:bg-surface-2"}`}>
                    <span className="font-mono text-[12px] font-semibold">V{x.version}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">
                        {x.uploaded ? <><Upload size={11} className="mr-1 inline" />Tải lên · {x.fileName || "video"}</> : <>{ARK_MODELS[x.model]?.label ?? x.model} · {x.draft ? "bản thử 480p" : x.res} · {x.dur}s{x.real ? "" : " · mô phỏng"}</>}
                      </span>
                      <span className="block text-[11.5px] text-muted">{when(x.startedAt)}{x.real && !x.uploaded ? ` · ${usd(x.cost)}` : ""}</span>
                    </span>
                    {x.id === current && <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[10.5px] font-medium text-accent">Đang dùng</span>}
                    <span className={st === "succeeded" ? "text-ok" : st === "failed" ? "text-err" : "text-accent"}>{st === "succeeded" ? "Xong" : st === "failed" ? "Lỗi" : "Đang chạy"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-col gap-2">
            {ok && url ? <video key={url} src={url} controls playsInline className="max-h-[44vh] w-full rounded-lg bg-black" /> : <div className="grid h-40 place-items-center rounded-lg bg-surface-2 px-2 text-center text-[12px] text-muted">{r && runState(r, now) === "failed" ? (r.err?.message || "Lần này không thành công.") : "Chưa có video để xem."}</div>}
            <div className="flex gap-2">
              <button disabled={!ok || !url} onClick={() => url && void downloadUrl(url, `${clip}_V${r!.version}.mp4`)} className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line text-[12.5px] transition hover:bg-surface-2 disabled:opacity-40"><Download size={13} /> Tải xuống</button>
              <button disabled={!ok || sel === current} onClick={() => { onUse(sel); onClose(); }} className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent text-[12.5px] font-medium text-[var(--accent-ink)] transition hover:brightness-110 disabled:opacity-40"><Check size={13} /> Dùng bản này</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
