"use client";

import Link from "next/link";
import { ArrowRight, Check, Lock, ListChecks } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Avatar } from "@/components/ui";
import type { GateStatus } from "@/lib/domain";
import { useEpisode } from "@/lib/episode";
import { useWorkspace } from "@/lib/workspace";

const meta: Record<GateStatus, { t: string; tone: "ok" | "info" | "idle" | "warn" }> = {
  done: { t: "Đã duyệt", tone: "ok" },
  active: { t: "Đang làm", tone: "info" },
  todo: { t: "Chưa bắt đầu", tone: "idle" },
  locked: { t: "Bị khóa", tone: "warn" },
};

export default function Episode() {
  const { gates } = useEpisode();
  const { episode } = useWorkspace();
  return (
    <Page>
      <PageHeader icon={ListChecks} help="page.episode" eyebrow={`Tập ${episode}`} title="Tiến trình tập" desc="Mỗi bước có một cổng duyệt. Chưa qua cổng thì chưa sang được bước sau." />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <ol className="relative">
          {gates.map((g, i) => {
            const last = i === gates.length - 1;
            return (
              <li key={g.key} className="reveal relative flex gap-5 pb-4" style={{ "--i": i } as React.CSSProperties}>
                {!last && <span style={{ "--d": `${i * 90 + 200}ms` } as React.CSSProperties} className={`grow-y absolute left-[19px] top-10 bottom-0 w-px ${g.status === "done" ? "bg-ok/50" : "bg-line-strong"}`} />}
                <div
                  className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${
                    g.status === "done" ? "border-ok bg-ok/15 text-ok"
                    : g.status === "active" ? "pulse border-accent bg-accent/15 text-accent"
                    : "border-line-strong bg-surface text-subtle"
                  }`}
                >
                  {g.status === "done" ? <Check size={18} strokeWidth={3} /> : g.status === "locked" ? <Lock size={15} /> : i + 1}
                </div>
                <div className={`surface lift flex-1 rounded-xl px-5 py-4 ${g.status === "active" ? "!border-accent/40" : ""} ${g.status === "locked" ? "opacity-60" : ""}`}>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-[15px] font-semibold">{g.label}</h3>
                    <Badge tone={meta[g.status].tone}>{meta[g.status].t}</Badge>
                    <div className="ml-auto">
                      {g.status === "active" && <Link href={g.href}><Btn variant="primary" size="sm" icon={ArrowRight}>Tiếp tục</Btn></Link>}
                      {(g.status === "done" || g.status === "todo") && <Link href={g.href}><Btn size="sm" variant="ghost">Mở</Btn></Link>}
                    </div>
                  </div>
                  {(g.at || g.status === "done") && (
                    <div className="mt-2 flex items-center gap-2 text-[13px] text-muted">
                      {g.status === "done" && <><Avatar name={g.by} size={20} /><span>{g.by}</span><span className="text-subtle">·</span></>}
                      <span>{g.at}</span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card title="Quy tắc cổng" help="card.gates" pad>
            <ul className="space-y-3 text-[13px] text-muted">
              <li className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />Chưa duyệt hết ảnh thì không viết hay chạy prompt video của tập.</li>
              <li className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />Còn mục CẦN XÁC NHẬN thì dừng, không tự bịa.</li>
              <li className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />Clip nối chỉ được gửi khi Khung cuối thật của clip trước đã được người xác nhận.</li>
              <li className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />Giọng không có bước duyệt.</li>
            </ul>
          </Card>
          <Card title="Vào giữa chừng" pad>
            <p className="text-[13px] text-muted">Tập sau có thể vào ở bất kỳ bước nào: nhập file cũ, gửi ảnh hoặc báo lỗi. Tool đọc trạng thái và cho biết đang ở đâu.</p>
          </Card>
        </aside>
      </div>
    </Page>
  );
}
