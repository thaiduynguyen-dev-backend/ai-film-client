"use client";

import { useState } from "react";
import { Activity, Ban, CheckCircle2, Clock, Copy, Download, KeyRound, RotateCcw, Wallet, Webhook } from "lucide-react";
import { Badge, Bar, Btn, Card, Page, PageHeader, Segmented, Stat, Td, Th, type Tone } from "@/components/ui";
import { useToast } from "@/components/Toast";
import { useHealth } from "@/lib/health";
import { initialTasks, type Task, type TaskStatus } from "@/lib/shots";
import { ACCOUNT_LIMITS, MODEL_LIST, RESULT_URL_HOURS, TASK_ID_DAYS, errInfo, usd } from "@/lib/ark";

const label: Record<TaskStatus, { t: string; tone: Tone }> = {
  queued: { t: "Chờ chạy", tone: "idle" },
  running: { t: "Đang chạy", tone: "info" },
  succeeded: { t: "Thành công", tone: "ok" },
  failed: { t: "Thất bại", tone: "err" },
  expired: { t: "Quá hạn chạy", tone: "warn" },
  cancelled: { t: "Đã hủy", tone: "idle" },
};


export default function Queue() {
  const toast = useToast();
  const { health, failed } = useHealth();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [plan, setPlan] = useState<"individual" | "enterprise">("individual");
  const concurrency = String(ACCOUNT_LIMITS[plan].concurrency);
  const [filter, setFilter] = useState<"all" | "active" | "done" | "problem">("all");

  const shown = tasks.filter((t) =>
    filter === "all" ? true
    : filter === "active" ? t.status === "running" || t.status === "queued"
    : filter === "done" ? t.status === "succeeded"
    : t.status === "failed" || t.status === "expired" || t.status === "cancelled",
  );
  const count = (s: TaskStatus) => tasks.filter((t) => t.status === s).length;
  const spent = tasks.reduce((a, t) => a + t.cost, 0);

  const cancel = (t: Task) => {
    setTasks((s) => s.map((x) => (x.id === t.id ? { ...x, status: "cancelled", cost: 0 } : x)));
    toast({ title: `Đã hủy ${t.clip} V${t.version}`, desc: "Chỉ hủy được khi tác vụ còn đang chờ.", tone: "warn" });
  };
  const retry = (t: Task) => {
    const v = Math.max(...tasks.filter((x) => x.clip === t.clip).map((x) => x.version)) + 1;
    const nt: Task = { ...t, id: `cgt-${Date.now().toString(36)}`, version: v, status: "queued", progress: 0, submitted: "vừa xong", errorCode: undefined, expiresInH: undefined, urlExpired: false };
    setTasks((s) => [nt, ...s]);
    toast({ title: `Đã đưa ${t.clip} V${v} vào hàng đợi`, desc: "Chạy lại với phiên bản prompt hiện tại.", tone: "info" });
  };
  const copy = async (id: string) => {
    try { await navigator.clipboard.writeText(id); toast({ title: "Đã chép task ID", desc: id, tone: "info" }); } catch { toast({ title: "Không chép được", desc: "Trình duyệt chặn clipboard.", tone: "warn" }); }
  };

  return (
    <Page wide>
      <PageHeader icon={Activity} help="nav.queue"
        eyebrow="BytePlus ModelArk"
        title="Hàng đợi API"
        desc={`Theo dõi mọi lần gọi Seedance: trạng thái, token, chi phí, hạn dùng của URL. BytePlus chỉ giữ video ${RESULT_URL_HOURS} giờ nên tool tải về storage riêng ngay khi xong.`}
        tag={<Badge tone="ok">Callback + polling dự phòng</Badge>}
      />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat icon={Activity} label="Đang chạy" help="q.running" value={String(count("running"))} hint={`Tối đa ${concurrency} cùng lúc`} tone="info" />
        <Stat icon={Clock} label="Chờ chạy" help="q.queued" value={String(count("queued"))} hint="Chỉ hủy được khi còn chờ" tone="idle" />
        <Stat icon={CheckCircle2} label="Thành công" help="q.succeeded" value={String(count("succeeded"))} hint="Đã tải về storage" tone="ok" />
        <Stat icon={Wallet} label="Chi phí hôm nay" help="q.spend" value={`$${spent.toFixed(2).replace(".", ",")}`} hint="Các lần chạy xong, theo token thật" tone="idle" />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card
          title="Tác vụ" help="q.tasks"
          right={
            <Segmented
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "Tất cả", count: tasks.length },
                { value: "active", label: "Đang xử lý", count: count("running") + count("queued") },
                { value: "done", label: "Xong", count: count("succeeded") },
                { value: "problem", label: "Có vấn đề", count: count("failed") + count("expired") + count("cancelled") },
              ]}
            />
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] [&_td]:whitespace-nowrap [&_td]:px-4 [&_th]:px-4">
              <thead>
                <tr><Th>Clip</Th><Th>Trạng thái</Th><Th>Tiến độ</Th><Th>Gửi lúc · model</Th><Th>Token · chi phí</Th><Th>Hạn URL</Th><Th /></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((t) => (
                  <tr key={t.id} className="reveal transition hover:bg-surface-2/50">
                    <Td>
                      <div className="font-mono font-semibold">{t.clip} <span className="font-normal text-muted">V{t.version}</span></div>
                      <button onClick={() => copy(t.id)} className="group mt-0.5 flex items-center gap-1 font-mono text-[10.5px] text-subtle transition hover:text-accent" title="Chép task ID">
                        {t.id} <Copy size={10} className="opacity-0 transition group-hover:opacity-100" />
                      </button>
                    </Td>
                    <Td>
                      <Badge tone={label[t.status].tone}>{label[t.status].t}</Badge>
                      {t.errorCode && (
                        <div className="mt-1 w-[210px] whitespace-normal text-[11px] leading-snug text-muted">
                          {errInfo(t.errorCode).label}
                          <div className="font-mono text-[10px] text-subtle">{t.errorCode}</div>
                          <div className="text-subtle">{errInfo(t.errorCode).hint} Không bị tính phí.</div>
                        </div>
                      )}
                    </Td>
                    <Td className="w-[130px]">
                      {t.status === "running" || t.status === "queued" ? (
                        <div className="relative">
                          <Bar value={t.progress} />
                          {t.status === "running" && <div className="shimmer pointer-events-none absolute inset-0 rounded-full" />}
                          <div className="mt-1 font-mono text-[10.5px] text-subtle">{t.status === "queued" ? "đang chờ" : `${t.progress}%`}</div>
                        </div>
                      ) : <span className="text-subtle">{t.dur}s</span>}
                    </Td>
                    <Td className="text-muted">{t.submitted}<div className="text-[10.5px] text-subtle">{t.model} · {t.res}{t.draft ? " · bản thử" : ""}</div></Td>
                    <Td className="font-mono tabular-nums">
                      {t.cost ? usd(t.cost) : "—"}
                      <div className="text-[10.5px] text-subtle">{t.cost ? `${t.tokens.toLocaleString("vi-VN")} token${t.status === "succeeded" ? "" : " (ước tính)"}` : t.status === "failed" ? "không tính phí" : ""}</div>
                    </Td>
                    <Td>
                      {t.expiresInH !== undefined ? (
                        <span className={`text-[12px] ${t.expiresInH < 6 ? "font-semibold text-err" : "text-muted"}`}>còn {t.expiresInH}h</span>
                      ) : t.urlExpired ? <span className="text-[12px] text-warn">đã hết, có bản lưu</span> : <span className="text-subtle">—</span>}
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        {t.status === "queued" && <Btn size="sm" variant="danger" icon={Ban} onClick={() => cancel(t)}>Hủy</Btn>}
                        {(t.status === "failed" || t.status === "cancelled") && <Btn size="sm" icon={RotateCcw} onClick={() => retry(t)}>Chạy lại</Btn>}
                        {t.status === "succeeded" && <Btn size="sm" variant="ghost" icon={Download} onClick={() => toast({ title: `Đang tải ${t.clip} V${t.version}`, desc: "Từ storage riêng, không phải URL của nhà cung cấp.", tone: "info" })}>Tải</Btn>}
                      </div>
                    </Td>
                  </tr>
                ))}
                {shown.length === 0 && <tr><td colSpan={7} className="px-5 py-10 text-center text-muted">Không có tác vụ nào.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-5">
          <Card title="Kết nối" help="q.connection" desc="Khóa API chỉ nằm ở máy chủ, không bao giờ xuống trình duyệt">
            <dl className="divide-y divide-line text-[13px]">
              <div className="flex items-center justify-between px-5 py-3"><dt className="text-muted">Backend</dt><dd>{failed ? <Badge tone="err">không kết nối được</Badge> : !health ? <Badge tone="idle">đang kiểm</Badge> : health.ok ? <Badge tone="ok">đã kết nối</Badge> : <Badge tone="err">lỗi database</Badge>}</dd></div>
              <div className="flex items-center justify-between px-5 py-3"><dt className="flex items-center gap-2 text-muted"><KeyRound size={14} /> API key BytePlus</dt><dd>{health ? (health.arkKey ? <Badge tone="ok">đã cấu hình</Badge> : <Badge tone="warn">chưa có ARK_API_KEY</Badge>) : <span className="text-subtle">—</span>}</dd></div>
              <div className="flex items-center justify-between px-5 py-3"><dt className="text-muted">Lưu trữ R2</dt><dd>{health ? (health.r2 ? <Badge tone="ok">đã cấu hình</Badge> : <Badge tone="warn">chưa cấu hình</Badge>) : <span className="text-subtle">—</span>}</dd></div>
              <div className="flex items-center justify-between px-5 py-3"><dt className="flex items-center gap-2 text-muted"><Webhook size={14} /> Callback</dt><dd>{health ? (health.publicBaseUrl ? <Badge tone="ok">có địa chỉ công khai</Badge> : <Badge tone="idle">chỉ polling</Badge>) : <span className="text-subtle">—</span>}</dd></div>
              <div className="flex items-center justify-between px-5 py-3"><dt className="text-muted">Python và FFmpeg</dt><dd>{health ? <span className="flex gap-1.5"><Badge tone={health.python ? "ok" : "err"} dot={false}>Python</Badge><Badge tone={health.ffmpeg ? "ok" : "err"} dot={false}>FFmpeg</Badge></span> : <span className="text-subtle">—</span>}</dd></div>
              <div className="flex items-center justify-between px-5 py-3"><dt className="text-muted">Polling dự phòng</dt><dd>mỗi 10 giây, tối đa 30 phút</dd></div>
              <div className="flex items-center justify-between px-5 py-3"><dt className="text-muted">Tự tải về storage</dt><dd><Badge tone="idle">chưa nối</Badge></dd></div>
              <div className="flex items-center justify-between px-5 py-3"><dt className="text-muted">Gói tài khoản</dt><dd><Segmented value={plan} onChange={setPlan} options={[{ value: "individual", label: `Cá nhân · ${ACCOUNT_LIMITS.individual.concurrency}` }, { value: "enterprise", label: `Doanh nghiệp · ${ACCOUNT_LIMITS.enterprise.concurrency}` }]} /></dd></div>
            </dl>
          </Card>

          <Card title="Tổng đã tiêu" help="q.total" pad>
            <div className="text-2xl font-semibold tabular-nums">${spent.toFixed(2).replace(".", ",")}</div>
            <p className="mt-2 text-[12px] text-muted">Cộng từ token thật của các lần gọi đã xong. Tác vụ bị kiểm duyệt chặn không bị tính phí.</p>
            <p className="mt-2 text-[12px] text-subtle">Đây không phải số dư tài khoản: BytePlus không có API xem số dư, hãy xem số dư trong console.</p>
          </Card>

          <Card title="Giới hạn theo model" help="q.limits">
            <table className="w-full text-[12.5px]">
              <thead><tr><Th>Model</Th><Th>Ảnh</Th><Th>Thời lượng</Th><Th>Độ phân giải</Th></tr></thead>
              <tbody className="divide-y divide-line">
                {MODEL_LIST.map((m) => (
                  <tr key={m.key}><Td className="font-medium">{m.label}</Td><Td>{m.maxImages}</Td><Td>{m.dur[0]}–{m.dur[1]}s</Td><Td>{m.resolutions.join(", ")}</Td></tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-line px-5 py-2.5 text-[11px] text-subtle">Theo tài liệu BytePlus ModelArk, kiểm ngày 27/11/2026. Task ID sống {TASK_ID_DAYS} ngày, kết quả {RESULT_URL_HOURS} giờ.</div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
