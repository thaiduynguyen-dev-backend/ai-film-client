"use client";

import { Paperclip, X } from "lucide-react";
import { useRef } from "react";
import { useToast } from "@/components/Toast";
import type { Attach } from "@/lib/chats";

const MAX = 80_000;

/** Nút đính kèm file kịch bản (.md hoặc .txt) vào tin nhắn, kèm chip tên file. Đọc văn bản ngay ở trình duyệt. */
export default function AttachScript({ files, onChange, disabled }: { files: Attach[]; onChange: (f: Attach[]) => void; disabled?: boolean }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files ?? []);
    e.target.value = "";
    const next = [...files];
    for (const f of list) {
      if (next.length >= 3) { toast({ title: "Tối đa 3 file mỗi tin", tone: "warn" }); break; }
      if (!/\.(md|txt|markdown)$/i.test(f.name)) { toast({ title: `Chưa đọc được ${f.name}`, desc: "Chỉ nhận file kịch bản .md hoặc .txt.", tone: "error" }); continue; }
      const content = (await f.text()).replace(/^\uFEFF/, "");
      if (!content.trim()) { toast({ title: `${f.name} rỗng`, tone: "error" }); continue; }
      if (content.length > MAX) toast({ title: `${f.name} dài quá, chỉ gửi ${MAX.toLocaleString("vi-VN")} ký tự đầu`, tone: "warn" });
      next.push({ name: f.name, content: content.slice(0, MAX) });
    }
    onChange(next);
  };
  return (
    <>
      <input ref={input} type="file" accept=".md,.txt,.markdown,text/markdown,text/plain" multiple hidden onChange={(e) => void pick(e)} />
      <button type="button" onClick={() => input.current?.click()} disabled={disabled} aria-label="Đính kèm file kịch bản" title="Đính kèm file kịch bản (.md hoặc .txt) để Agent review rồi chat tiếp" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-fg disabled:opacity-50"><Paperclip size={18} /></button>
    </>
  );
}

export function AttachChips({ files, onChange }: { files: Attach[]; onChange: (f: Attach[]) => void }) {
  if (!files.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-1 pb-2">
      {files.map((f, i) => (
        <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-1 text-[12px]">
          <Paperclip size={11} className="text-accent" /> {f.name} <span className="text-subtle">· {Math.max(1, Math.round(f.content.length / 1024))} KB</span>
          <button type="button" onClick={() => onChange(files.filter((_, k) => k !== i))} aria-label={`Bỏ ${f.name}`} className="text-subtle hover:text-err"><X size={12} /></button>
        </span>
      ))}
    </div>
  );
}
