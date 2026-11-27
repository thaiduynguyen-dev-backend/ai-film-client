import { CheckCircle2, CircleDashed, Plus, ScrollText } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Td, Th } from "@/components/ui";
import { logRows } from "@/lib/mock";
import { MODEL_LIST } from "@/lib/ark";

export default function Log() {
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
              ["Phiên bản file", "Reverse_v3"],
              ["Đã xong", "Nhập kịch bản, tài sản, T1C01"],
              ["Đang chờ", "Duyệt 4 ảnh; xác nhận Khung cuối thật T1C02"],
              ["Việc tiếp theo", "Áp bản nhẹ cho T1C02, chạy T1C03"],
            ].map(([k, v]) => (
              <div key={k}><dt className="text-[11px] font-medium uppercase tracking-wider text-subtle">{k}</dt><dd className="mt-0.5">{v}</dd></div>
            ))}
          </dl>
        </Card>

        <Card title="Các lần chạy">
          <table className="w-full text-[13.5px]">
            <thead><tr><Th>Lần</Th><Th>Clip</Th><Th>Kết quả</Th><Th>Lỗi</Th><Th>Cách sửa</Th><Th>Giả thuyết</Th></tr></thead>
            <tbody className="divide-y divide-line">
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
