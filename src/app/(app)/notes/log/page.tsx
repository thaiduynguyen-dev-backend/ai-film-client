"use client";

import { CheckCircle2, CircleDashed, Plus, ScrollText } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Td, Th } from "@/components/ui";
import { MODEL_LIST } from "@/lib/ark";
import { useEpisode } from "@/lib/episode";

/** Nhật ký các lần chạy: mỗi lần gửi clip một dòng. Chưa có lần chạy nào. */
type LogRow = { n: number; clip: string; result: string; err: string; fix: string; hyp: string };
const logRows: LogRow[] = [];

export default function Log() {
  const { gates, ready } = useEpisode();
  const doneLabels = gates.filter((g) => g.status === "done").map((g) => g.label);
  const active = gates.find((g) => g.status === "active");
  return (
    <Page>
      <PageHeader icon={ScrollText} help="tab.log"
        eyebrow="Bàn giao giữa các ca"
        title="Nhật ký"
        desc="Mỗi lần chạy một dòng. Từ đây cập nhật độ tin cậy của quy tắc."
        actions={<Btn variant="primary" icon={Plus}>Thêm dòng</Btn>}
      />

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <Card title="Tình hình hiện tại" desc="Tự cập nhật sau mỗi lần giao">
          <dl className="space-y-4 px-5 pb-5 text-[13.5px]">
            {[
              ["Đã xong", ready ? (doneLabels.join(", ") || "Chưa có bước nào") : "Chưa nhập kịch bản"],
              ["Đang chờ", active ? `${active.label}${active.at ? `: ${active.at}` : ""}` : "—"],
            ].map(([k, v]) => (
              <div key={k}><dt className="text-[11px] font-medium uppercase tracking-wider text-subtle">{k}</dt><dd className="mt-0.5">{v}</dd></div>
            ))}
          </dl>
        </Card>

        <Card title="Các lần chạy">
          <table className="w-full text-[13.5px]">
            <thead><tr><Th>Lần</Th><Th>Clip</Th><Th>Kết quả</Th><Th>Lỗi</Th><Th>Cách sửa</Th><Th>Giả thuyết</Th></tr></thead>
            <tbody className="divide-y divide-line">
              {logRows.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-[13px] text-muted">Chưa có lần chạy nào. Mỗi lần gửi clip lên API sẽ có một dòng ở đây.</td></tr>
              )}
              {logRows.map((r, i) => (
                <tr key={r.n} className="reveal transition hover:bg-surface-2/50" style={{ "--i": i + 3 } as React.CSSProperties}>
                  <Td className="tabular-nums text-subtle">{r.n}</Td>
                  <Td className="font-mono">{r.clip}</Td>
                  <Td><Badge tone={r.result === "Thành công" ? "ok" : "err"}>{r.result}</Badge></Td>
                  <Td className="max-w-[200px] text-muted">{r.err || "—"}</Td>
                  <Td className="max-w-[200px] text-muted">{r.fix || "—"}</Td>
                  <Td>
                    <span className={`inline-flex items-center gap-1.5 text-[12.5px] ${r.hyp === "Đã chạy được" ? "text-ok" : "text-warn"}`}>
                      {r.hyp === "Đã chạy được" ? <CheckCircle2 size={14} /> : <CircleDashed size={14} />}{r.hyp}
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      <div className="mt-5">
        <Card title="Capability matrix" help="card.capability" desc="Giới hạn theo model, áp trước khi gửi">
          <table className="w-full text-[13.5px]">
            <thead><tr><Th>Model</Th><Th>Ảnh ref</Th><Th>Thời lượng</Th><Th>Độ phân giải</Th><Th>Ghi chú</Th></tr></thead>
            <tbody className="divide-y divide-line">
              {MODEL_LIST.map((m) => (
                <tr key={m.key}><Td className="font-medium">{m.label}</Td><Td>{m.maxImages}</Td><Td>{m.dur[0]}–{m.dur[1]}s</Td><Td>{m.resolutions.join(", ")}</Td><Td><Badge tone={m.key === "2.5" ? "info" : "idle"}>{m.note}</Badge></Td></tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-line px-5 py-3 text-xs text-subtle">Theo tài liệu BytePlus ModelArk (kiểm ngày 27/11/2026). Tổng tham chiếu: 2.5 tối đa 50 (30 ảnh, 10 video, 10 audio), 2.0 tối đa 15.</div>
        </Card>
      </div>
    </Page>
  );
}
