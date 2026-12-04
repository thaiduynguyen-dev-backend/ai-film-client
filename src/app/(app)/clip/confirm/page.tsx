"use client";

import { ClipPicker } from "@/components/SectionTabs";
import { MARKER_COLORS } from "@/lib/palette";
import { Download, LockOpen, ScanEye, TriangleAlert, ScanFace } from "lucide-react";
import { Badge, Btn, Page, PageHeader, Poster } from "@/components/ui";
import { ClipPlayer } from "@/components/ClipPlayer";
import { videoOf } from "@/lib/shots";
import type { Frame } from "@/lib/domain";
import { useToast } from "@/components/Toast";
import { useClipParam } from "@/lib/useClip";
import { useEpisode } from "@/lib/episode";
import { useRuns } from "@/lib/runs";

function parse(pos: string): [number, number] {
  const m = pos.replace(/[()−]/g, (c) => (c === "−" ? "-" : "")).split(",").map(Number);
  return [m[0] ?? 0, m[1] ?? 0];
}

function FloorPlan({ rows }: { rows: Frame["rows"] }) {
  const W = 280, H = 190, pad = 22;
  const sx = (x: number) => pad + ((x + 2.5) / 5) * (W - pad * 2);
  const sy = (y: number) => H - pad - (y / 2.5) * (H - pad * 2);
  const colors = MARKER_COLORS;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-line bg-surface-2/60">
      <defs>
        <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <path d="M22 0H0V22" fill="none" stroke="var(--line)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={W} height={H} fill="url(#grid)" />
      <rect x={pad} y={pad} width={W - pad * 2} height={H - pad * 2} fill="none" stroke="var(--line-strong)" strokeWidth="1.5" rx="4" />
      <text x={W / 2} y={pad - 8} textAnchor="middle" fontSize="9" fill="var(--subtle)">TƯỜNG BẮC</text>
      {rows.map((r, i) => {
        const [x, y] = parse(r.pos);
        const c = colors[i % colors.length];
        return (
          <g key={r.who}>
            <circle className="ping-soft" cx={sx(x)} cy={sy(y)} r="10" fill={c} opacity="0.35" style={{ animationDelay: `${i * 0.6}s` }} />
            <circle cx={sx(x)} cy={sy(y)} r="15" fill={c} opacity="0.15" />
            <circle cx={sx(x)} cy={sy(y)} r="7" fill={c} stroke="var(--surface)" strokeWidth="2" />
            <text x={sx(x)} y={sy(y) - 12} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--fg)">{r.who}</text>
            <text x={sx(x)} y={sy(y) + 22} textAnchor="middle" fontSize="8.5" fill="var(--muted)" fontFamily="var(--font-geist-mono)">{r.pos}</text>
          </g>
        );
      })}
    </svg>
  );
}

const Hand = ({ v }: { v: string }) =>
  v === "?" ? <Badge tone="warn" dot={false}>Chưa rõ</Badge> : v === "Trống" ? <span className="text-subtle">Trống</span> : <span className="font-medium">{v}</span>;

export default function FinalFrames() {
  // Khung cuối do người duyệt xác nhận sau khi xem video của clip (hiện là video mô phỏng, chưa có dữ liệu vị trí nhân vật)
  const { clips } = useEpisode();
  const runs = useRuns();
  const toast = useToast();
  const [clipId] = useClipParam();
  const list: Frame[] = clips.filter((c) => c.run?.videoUrl).map((c) => ({ clip: c.id, confirmed: !!c.run?.fullConfirmed, rows: [] }));
  const mine = list.filter((f) => f.clip === clipId);
  const confirm = (clip: string) => {
    runs.confirm(clip);
    toast({ title: `Đã xác nhận KhungCuoi${clip}`, desc: "Clip phụ thuộc đã được mở khóa để gửi lên API." });
  };

  return (
    <Page>
      <div className="mb-4"><ClipPicker /></div>
      <PageHeader icon={ScanFace} help="tab.confirm"
        eyebrow="Bước 6 · Chạy và sửa"
        title="Xác nhận cuối clip"
        desc="Nguồn duy nhất của trạng thái cuối clip. Người xác nhận thì clip sau mới được mở khóa."
        tag={<Badge tone="warn">{list.filter((f) => !f.confirmed).length} chờ xác nhận</Badge>}
      />

      <div className="space-y-5">
        {mine.length === 0 && (
          <div className="surface rounded-xl p-10 text-center">
            <div className="text-[15px] font-semibold">{clipId} chưa có video</div>
            <p className="mx-auto mt-1 max-w-md text-[13px] text-muted">Phần này dùng sau khi clip chạy xong: bạn xem khung cuối thật rồi xác nhận để clip kế được dùng làm reference.</p>
          </div>
        )}
        {mine.map((f) => (
          <section key={f.clip} className={`surface lift overflow-hidden rounded-xl ${!f.confirmed ? "!border-warn/30" : ""}`}>
            <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
              <h2 className="font-mono text-[15px] font-semibold">KhungCuoi{f.clip}</h2>
              {f.confirmed ? <span className="pop inline-flex"><Badge tone="ok">Đã xác nhận</Badge></span> : <Badge tone="warn">Chờ xác nhận</Badge>}
              <span className="ml-auto text-xs text-subtle">Đối chiếu với START STATE clip sau: lệch tay hoặc vị trí quá 0,35 m là lỗi</span>
            </div>

            <div className="grid gap-6 p-5 lg:grid-cols-[270px_300px_1fr]">
              <div>
                {videoOf(f.clip) ? <ClipPlayer src={videoOf(f.clip)!} startAt={-0.04} endButton /> : <Poster name={f.clip} kind="frame" caption={f.clip} className="w-full" />}
                <Btn size="sm" className="mt-2.5 w-full" icon={Download}>Tải xuống</Btn>
              </div>
              <div>
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">Mặt bằng (mét)</div>
                <FloorPlan rows={f.rows} />
              </div>
              <div className="min-w-0">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">Trạng thái từng nhân vật</div>
                <div className="space-y-2">
                  {f.rows.length === 0 && <p className="rounded-xl border border-dashed border-line-strong p-3.5 text-[12.5px] text-subtle">Chế độ mô phỏng: chưa có dữ liệu vị trí từng nhân vật. Bản thật sẽ lấy từ khung cuối của video và đối chiếu với START STATE của clip sau.</p>}
                  {f.rows.map((r) => (
                    <div key={r.who} className="rounded-xl border border-line bg-surface-2/50 p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold">{r.who}</span>
                        <Badge tone={r.inFrame === "Trong" ? "ok" : "idle"}>{r.inFrame} khung</Badge>
                        <span className="ml-auto font-mono text-xs text-subtle">{r.pos}</span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-3 text-[13px]">
                        <div><div className="text-[11px] text-subtle">Tay trái</div><Hand v={r.left} /></div>
                        <div><div className="text-[11px] text-subtle">Tay phải</div><Hand v={r.right} /></div>
                        <div><div className="text-[11px] text-subtle">Tư thế</div><span>{r.pose}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
                {f.unconfirmed && (
                  <div className="mt-3 flex gap-2.5 rounded-xl border border-warn/30 bg-warn/5 p-3.5 text-[13px]">
                    <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" />
                    <div><span className="font-medium text-warn">Chưa xác nhận:</span> {f.unconfirmed}<div className="mt-0.5 text-xs text-subtle">Mục này không được dùng làm điều kiện đầu cảnh.</div></div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-line bg-surface-2/40 px-5 py-3">
              <Btn icon={ScanEye}>Gợi ý bằng mô hình thị giác</Btn>
              <Btn variant="primary" icon={LockOpen} disabled={f.confirmed} onClick={() => confirm(f.clip)}>
                {f.confirmed ? "Đã mở khóa clip sau" : "Xác nhận và mở khóa"}
              </Btn>
            </div>
          </section>
        ))}
      </div>
    </Page>
  );
}
