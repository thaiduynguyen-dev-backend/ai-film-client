"use client";

import { useState } from "react";
import { AlertTriangle, Check, FileUp, MessageSquareQuote, Sparkles, Hand, ArrowRight, FileText } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Poster } from "@/components/ui";
import { confirmItems } from "@/lib/mock";
import { useToast } from "@/components/Toast";

const meta: [string, string][] = [
  ["kieu_mo_tap_sau", "LIEN_MACH"],
  ["tham_chieu_khung_cuoi", "CO"],
  ["diem_noi", "Dante đứng cạnh bàn, tờ giấy trong tay phải"],
  ["tai_san_moi", "BacSiHart, HoaDonVienPhi"],
  ["cho_phep_cham", "Nhẹ: chạm vai"],
  ["gia_dinh", "Cửa mở vào trong"],
];

const beats = [
  { n: 1, who: "Elena", text: "Elena quỳ cạnh giường, váy cưới rách.", dialog: "", touch: false, clip: "T1C01" },
  { n: 2, who: "Dante", text: "Dante bước vào, đặt nhẫn lên bàn.", dialog: "You signed it. It is done.", touch: false, clip: "T1C01" },
  { n: 3, who: "Dante", text: "Dante đặt tay lên vai Elena.", dialog: "", touch: true, clip: "T1C02" },
  { n: 4, who: "Elena", text: "Elena ngẩng lên, nước mắt chảy.", dialog: "Then why are you here?", touch: false, clip: "T1C02" },
];

const newAssets = ["BacSiHart", "HoaDonVienPhi", "PhongNguTren"];

export default function Script() {
  const [items, setItems] = useState(confirmItems);
  const left = items.filter((i) => !i.done).length;
  const toast = useToast();

  return (
    <Page>
      <PageHeader icon={FileText} help="tab.script"
        eyebrow="Bước 1 · Nhập và kiểm"
        title="Nhập kịch bản"
        desc="Nhập file KB-TAP v1 hoặc xlsx. Tool đọc, kiểm và liệt kê những chỗ cần người xác nhận."
        tag={<Badge tone="ok">0 lỗi E</Badge>}
        actions={<><Btn icon={FileUp}>Nhập KB-TAP v1</Btn><Btn variant="primary" icon={FileUp}>Nhập xlsx</Btn></>}
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          <Card title="META của tập T1" desc="Các trường bên dựng sử dụng">
            <div className="grid gap-px bg-line sm:grid-cols-2">
              {meta.map(([k, v]) => (
                <div key={k} className="bg-surface px-5 py-3.5">
                  <div className="font-mono text-[11px] text-subtle">{k}</div>
                  <div className="mt-1 text-[13.5px] font-medium">{v}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Beat và gợi ý gộp clip" right={<Badge tone="info">Kiểu kết cuối tập: B</Badge>}>
            <ol className="px-5 pb-5">
              {beats.map((b, i) => (
                <li key={b.n} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < beats.length - 1 && <span className="absolute left-[15px] top-8 bottom-0 w-px bg-line-strong" />}
                  <div className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-strong bg-surface-2 text-xs font-semibold text-muted">{b.n}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-medium">{b.text}</span>
                      {b.touch && <Badge tone="warn"><Hand size={11} className="inline" /> Chạm người: cần bản nhẹ</Badge>}
                      <span className="ml-auto font-mono text-[11px] text-subtle">→ {b.clip}</span>
                    </div>
                    {b.dialog && (
                      <div className="mt-2 inline-flex items-start gap-2 rounded-lg bg-surface-2 px-3 py-2 text-[13px] ring-1 ring-inset ring-line">
                        <MessageSquareQuote size={14} className="mt-0.5 shrink-0 text-accent" />
                        <span><span className="text-muted">{b.who}:</span> “{b.dialog}”</span>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <div className="flex items-center gap-2 border-t border-line bg-surface-2/50 px-5 py-3 text-[13px] text-muted">
              <Sparkles size={15} className="text-accent" />
              Gợi ý: gộp beat 1–2 thành T1C01 (12 giây), beat 3–4 thành T1C02 (10 giây).
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card title="Tài sản mới / chưa có ảnh" right={<Badge tone="warn">{newAssets.length}</Badge>}>
            <ul className="space-y-1 px-3 pb-3">
              {newAssets.map((n) => (
                <li key={n} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2">
                  <Poster name={n} className="w-8" ratio="1:1" />
                  <span className="flex-1 font-mono text-[13px]">{n}</span>
                  <Badge tone="warn">Chưa có ảnh</Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="CẦN XÁC NHẬN" desc="Chưa trả lời hết thì dừng, không tự bịa" right={left ? <Badge tone="warn">{left} chưa trả lời</Badge> : <Badge tone="ok">Hoàn tất</Badge>}>
            <ul className="space-y-3 px-5 pb-4">
              {items.map((it) => (
                <li key={it.id} className={`rounded-xl border p-3.5 transition-colors duration-500 ${it.done ? "border-ok/25 bg-ok/5" : "border-warn/30 bg-warn/5"}`}>
                  <div className="flex gap-2.5 text-[13.5px]">
                    <span key={String(it.done)} className={`pop mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${it.done ? "bg-ok text-bg" : "bg-warn text-bg"}`}>
                      {it.done ? <Check size={12} strokeWidth={3} /> : <AlertTriangle size={11} />}
                    </span>
                    <span>{it.q}</span>
                  </div>
                  <input
                    value={it.a}
                    placeholder="Nhập câu trả lời…"
                    onChange={(e) => setItems((s) => s.map((x) => (x.id === it.id ? { ...x, a: e.target.value, done: e.target.value.trim() !== "" } : x)))}
                    className="mt-2.5 h-9 w-full rounded-lg border border-line-strong bg-surface px-3 text-[13.5px] outline-none placeholder:text-subtle focus:border-accent"
                  />
                </li>
              ))}
            </ul>
            <div className="border-t border-line p-4">
              <Btn variant="primary" disabled={left > 0} className="w-full" icon={ArrowRight} onClick={() => toast({ title: "Đã qua cổng Nhập kịch bản", desc: "Chuyển sang bước Tài sản và duyệt ảnh." })}>Qua cổng: sang bước Tài sản</Btn>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
