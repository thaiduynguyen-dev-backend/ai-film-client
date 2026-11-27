"use client";

import { useState } from "react";
import { Check, Mic, Pause, Play, RotateCcw, ShieldAlert, Upload, X, Images } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Poster, Segmented } from "@/components/ui";
import { assets as initial, voices, type Asset } from "@/lib/mock";
import { useToast } from "@/components/Toast";

const tone = { "Đã duyệt": "ok", "Cần tạo lại": "err", "Chưa tạo": "idle" } as const;
const kindOf = (t: Asset["type"]) => (t === "Nhân vật" ? "person" : t === "Địa điểm" ? "place" : "prop");
const types = ["Tất cả", "Nhân vật", "Trang phục", "Đạo cụ", "Giấy tờ", "Địa điểm"] as const;

function Wave({ seed, playing }: { seed: number; playing: boolean }) {
  return (
    <div className="flex h-9 flex-1 items-center gap-[3px]">
      {Array.from({ length: 38 }, (_, i) => {
        const h = 22 + ((i * 37 + seed * 11) % 70);
        return (
          <span
            key={i}
            className="w-[3px] rounded-full bg-accent/70"
            style={{ height: `${h}%`, animation: playing ? `wave ${0.6 + (i % 5) * 0.12}s ease-in-out infinite` : undefined, opacity: playing ? 1 : 0.55 }}
          />
        );
      })}
    </div>
  );
}

export default function Assets() {
  const [list, setList] = useState<Asset[]>(initial);
  const [filter, setFilter] = useState<(typeof types)[number]>("Tất cả");
  const [sel, setSel] = useState<string[]>([]);
  const [playing, setPlaying] = useState<string | null>(null);
  const toast = useToast();

  const shown = list.filter((a) => filter === "Tất cả" || a.type === filter);
  const set = (status: Asset["status"]) => {
    const n = sel.length;
    setList((s) => s.map((a) => (sel.includes(a.id) ? { ...a, status } : a)));
    setSel([]);
    toast(status === "Đã duyệt"
      ? { title: `Đã duyệt ${n} ảnh`, desc: "Ghi dữ liệu từ ảnh vào Thông tin cố định." }
      : { title: `Đã đánh dấu ${n} ảnh cần tạo lại`, desc: "Thêm prompt sửa ở ghi chú duyệt.", tone: "warn" });
  };
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const tooMany = sel.length > 10;
  const pending = list.filter((a) => a.status !== "Đã duyệt").length;
  const count = (t: string) => (t === "Tất cả" ? list.length : list.filter((a) => a.type === t).length);

  return (
    <Page>
      <PageHeader icon={Images} help="tab.assets"
        eyebrow="Bước 2–4 · Tài sản và giọng"
        title="Tài sản và giọng"
        desc="Ảnh tham chiếu và audio. Ảnh chưa duyệt hết thì không được viết hay chạy prompt video."
        tag={pending ? <Badge tone="warn">{pending} chưa duyệt</Badge> : <Badge tone="ok">Đã duyệt hết</Badge>}
        actions={<Btn variant="primary" icon={Upload}>Tải ảnh lên</Btn>}
      />

      <div className="mb-5 flex gap-3 rounded-xl border border-warn/30 bg-warn/5 p-3.5 text-[13px]">
        <ShieldAlert size={18} className="mt-0.5 shrink-0 text-warn" />
        <div className="text-muted">
          <span className="font-medium text-fg">Ảnh nhân vật và quy định mặt người thật của BytePlus.</span> Ảnh tải lên trực tiếp mà giống mặt người thật sẽ bị chặn khi gửi. Dùng ảnh do model BytePlus tạo ra, nhân vật số có sẵn, hoặc ảnh đã đăng ký thành <span className="font-mono text-[12px]">asset://</span> có cấp phép. Audio tham chiếu nhận wav hoặc mp3, mỗi file tối đa 15 MB.
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={types.map((t) => ({ value: t, label: t, count: count(t) }))}
        />
        <span className="text-xs text-subtle">Chọn nhiều ảnh để duyệt cùng lúc (tối đa 10 ảnh mỗi lượt)</span>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {shown.map((a, ai) => {
          const on = sel.includes(a.id);
          return (
            <button
              key={a.id}
              onClick={() => toggle(a.id)}
              style={{ "--i": ai } as React.CSSProperties}
              className={`surface reveal lift group relative rounded-xl p-2.5 text-left ${on ? "!border-accent ring-2 ring-accent/40" : ""}`}
            >
              <div className="relative flex aspect-[4/5] items-center justify-center rounded-lg bg-surface-2/70 p-2">
                {a.versions ? (
                  <Poster name={a.name} ratio={a.ratio as "9:16" | "1:1"} kind={kindOf(a.type)} className={a.ratio === "9:16" ? "h-full" : "w-full"} />
                ) : (
                  <div className="flex h-full w-full items-center justify-center rounded-lg border border-dashed border-line-strong text-xs text-subtle">
                    Chưa có ảnh
                  </div>
                )}
                <span key={String(on)} className={`${on ? "pop " : ""}absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-md border transition ${on ? "border-accent bg-accent text-accent-ink" : "border-white/30 bg-black/30 text-transparent group-hover:text-white/60"}`}>
                  <Check size={13} strokeWidth={3} />
                </span>
                {a.versions > 0 && <span className="absolute right-2 top-2 rounded-md bg-black/50 px-1.5 py-0.5 font-mono text-[10px] text-white/85">V{a.versions}</span>}
              </div>
              <div className="px-0.5 pt-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[13px] font-medium">{a.name}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[11.5px] text-subtle">
                  <span>{a.type}</span><span>{a.ratio}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge tone={tone[a.status]}>{a.status}</Badge>
                  {a.type === "Nhân vật" && a.src && (
                    <Badge tone={a.src === "upload" ? "warn" : "ok"} dot={false}>{a.src === "model" ? "Model tạo" : a.src === "asset" ? "asset://" : "Tải lên"}</Badge>
                  )}
                </div>
                {a.note && <p className="mt-2 text-[11.5px] leading-snug text-err/90">{a.note}</p>}
              </div>
            </button>
          );
        })}
      </div>

      {/* Voices */}
      <div className="mt-8">
        <Card title="Voice tham chiếu" desc="Audio tạo ngoài tool (ElevenLabs), đặt tên <Ten>Voice. Không có bước duyệt giọng." right={<Btn size="sm" icon={Upload}>Tải audio lên</Btn>}>
          <ul className="divide-y divide-line">
            {voices.map((v, i) => (
              <li key={v.name} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                <div className="flex min-w-[200px] items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10 text-accent"><Mic size={16} /></div>
                  <div>
                    <div className="font-mono text-[13.5px] font-medium">{v.name}</div>
                    <div className="text-xs text-subtle">{v.who}</div>
                  </div>
                </div>
                <p className="min-w-[220px] flex-1 text-[13px] text-muted">{v.desc}</p>
                {v.state === "Đã tạo" ? (
                  <div className="flex w-72 items-center gap-3">
                    <button
                      onClick={() => setPlaying(playing === v.name ? null : v.name)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink transition hover:brightness-110"
                      aria-label="Phát thử"
                    >
                      {playing === v.name ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
                    </button>
                    <Wave seed={i + 2} playing={playing === v.name} />
                  </div>
                ) : (
                  <div className="w-72 text-[13px] text-subtle">Chưa có audio</div>
                )}
                <Badge tone={v.state === "Đã tạo" ? "ok" : "idle"}>{v.state}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Sticky action bar */}
      <div className={`no-reveal fixed bottom-6 left-1/2 z-40 -translate-x-1/2 transition-all duration-300 lg:ml-[128px] ${sel.length ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"}`}>
        <div className="flex items-center gap-3 rounded-2xl border border-line-strong bg-surface-2/95 px-4 py-3 shadow-2xl backdrop-blur-xl">
          <span className={`text-sm font-medium tabular-nums ${tooMany ? "text-err" : ""}`}>{sel.length}/10 ảnh đã chọn</span>
          <span className="h-5 w-px bg-line-strong" />
          <Btn variant="ghost" size="sm" icon={X} onClick={() => setSel([])}>Bỏ chọn</Btn>
          <Btn variant="danger" size="sm" icon={RotateCcw} disabled={tooMany} onClick={() => set("Cần tạo lại")}>Cần tạo lại</Btn>
          <Btn variant="primary" size="sm" icon={Check} disabled={tooMany} onClick={() => set("Đã duyệt")}>Duyệt</Btn>
        </div>
      </div>
    </Page>
  );
}
