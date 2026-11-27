"use client";

import { useState } from "react";
import { Check, FileSpreadsheet, Plus, Scale } from "lucide-react";
import { Badge, Btn, Card, Page, PageHeader, Segmented, Td, Th } from "@/components/ui";
import { ledger, scriptRequest } from "@/lib/mock";
import { useToast } from "@/components/Toast";

export default function Ledger() {
  const [tab, setTab] = useState<"ledger" | "req">("ledger");
  const [blocks, setBlocks] = useState(scriptRequest);
  const toast = useToast();
  const first4 = blocks.slice(0, 4).every((b) => b.state === "Đã chốt");
  const toggle = (n: number) => {
    const b = blocks.find((x) => x.n === n)!;
    setBlocks((s) => s.map((x) => (x.n === n ? { ...x, state: x.state === "Đã chốt" ? "Nháp" : "Đã chốt" } : x)));
    if (b.state !== "Đã chốt") toast({ title: `Đã chốt khối ${n}`, desc: b.title });
  };
  const setBody = (n: number, body: string) => setBlocks((s) => s.map((b) => (b.n === n ? { ...b, body } : b)));

  return (
    <Page>
      <PageHeader icon={Scale} help="tab.ledger"
        eyebrow="Bước 7 · Vòng khép kín"
        title="Sổ chuẩn và yêu cầu kịch bản"
        desc="Video là chuẩn, kịch bản sửa theo video. Tập sau được viết theo những gì video thật đã cho thấy."
        actions={<Btn icon={FileSpreadsheet}>Xuất xlsx cho skill kịch bản</Btn>}
      />

      <div className="mb-5 flex items-center justify-between">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "ledger", label: "Sổ chuẩn", count: ledger.length },
            { value: "req", label: "Yêu cầu kịch bản T2", count: blocks.filter((b) => b.state === "Đã chốt").length },
          ]}
        />
        {tab === "ledger" && <Btn size="sm" icon={Plus}>Thêm dòng</Btn>}
      </div>

      {tab === "ledger" ? (
        <Card>
          <table className="w-full text-[13.5px]">
            <thead>
              <tr><Th>Tập</Th><Th>Mục</Th><Th>Nội dung chuẩn theo video</Th><Th>Khác kịch bản gốc</Th><Th>Kịch bản đã biết</Th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ledger.map((r) => (
                <tr key={r.item} className="transition hover:bg-surface-2/50">
                  <Td className="text-muted">{r.ep}</Td>
                  <Td className="font-medium">{r.item}</Td>
                  <Td className="text-muted">{r.std}</Td>
                  <Td>{r.diff ? <Badge tone="warn">Khác</Badge> : <span className="text-subtle">—</span>}</Td>
                  <Td><Badge tone={r.known === "Rồi" ? "ok" : "idle"}>{r.known}</Badge></Td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <>
          <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
            {first4 ? <Badge tone="ok">Sẵn sàng viết tập kế</Badge> : <Badge tone="warn">Khối 1–4 chưa chốt hết</Badge>}
            <span className="text-[13px] text-muted">Khối 1–4 ở trạng thái Nháp khi giao cùng tab video; chỉ Đã chốt sau khi người dùng gửi video, feedback và đối chiếu khung cuối thật.</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {blocks.map((b, bi) => (
              <div key={b.n} style={{ "--i": bi } as React.CSSProperties} className={`surface reveal rounded-xl p-4 ${b.state === "Đã chốt" ? "!border-ok/30" : ""}`}>
                <div className="flex items-center gap-3">
                  <span key={b.state} className={`pop flex h-7 w-7 items-center justify-center rounded-lg text-[13px] font-semibold ${b.state === "Đã chốt" ? "bg-ok/15 text-ok" : "bg-surface-3 text-muted"}`}>{b.n}</span>
                  <h3 className="flex-1 text-[14px] font-semibold">{b.title}</h3>
                  <Btn size="sm" variant={b.state === "Đã chốt" ? "secondary" : "primary"} icon={b.state === "Đã chốt" ? Check : undefined} onClick={() => toggle(b.n)}>
                    {b.state === "Đã chốt" ? "Đã chốt" : "Chốt"}
                  </Btn>
                </div>
                <textarea
                  value={b.body}
                  onChange={(e) => setBody(b.n, e.target.value)}
                  rows={3}
                  placeholder="Chưa có nội dung"
                  className="mt-3 w-full resize-none rounded-lg border border-line-strong bg-surface-2/60 p-3 text-[13px] outline-none placeholder:text-subtle focus:border-accent"
                />
              </div>
            ))}
          </div>
        </>
      )}
    </Page>
  );
}
