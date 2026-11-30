"use client";

import { useMemo, useState } from "react";
import { History, Pencil, Plus, Search, BookMarked } from "lucide-react";
import { Btn, Page, PageHeader } from "@/components/ui";
import { useImportedScript, type ImportedScript } from "@/lib/scriptImport";
import { useWorkspace, type Project } from "@/lib/workspace";

type Group = { group: string; items: [string, string][] };

/** Thông tin cố định lấy từ dự án và từ kịch bản đã nhập (META, khởi tạo nhân vật). Không còn dữ liệu mẫu. */
function buildFixedInfo(project: Project, d?: ImportedScript): Group[] {
  const items: [string, string][] = [["Tên phim", project.name], ["Tỉ lệ khung", project.ratio]];
  if (project.note) items.push(["Mô tả", project.note]);
  if (d) items.push(["Ngôn ngữ thoại", d.language], ["Mức nhạy cảm", d.level]);
  const out: Group[] = [{ group: "Dự án", items }];
  if (d) {
    out.push({ group: `META của tập T${d.tap}`, items: Object.entries(d.meta) });
    for (const [who, kv] of Object.entries(d.init ?? {})) out.push({ group: who === "chung" ? "Khởi tạo chung" : `Nhân vật ${who}`, items: Object.entries(kv) });
  }
  return out.filter((g) => g.items.length > 0);
}

export default function FixedInfo() {
  const [q, setQ] = useState("");
  const { project } = useWorkspace();
  const { stored } = useImportedScript();
  const fixedInfo = useMemo(() => buildFixedInfo(project, stored?.data), [project, stored]);
  const [active, setActive] = useState("");
  const activeGroup = active || fixedInfo[0]?.group;
  const groups = fixedInfo
    .map((g) => ({ ...g, items: g.items.filter(([k, v]) => !q || (k + v).toLowerCase().includes(q.toLowerCase())) }))
    .filter((g) => g.items.length);

  return (
    <Page>
      <PageHeader icon={BookMarked} help="tab.info"
        eyebrow="Từ điển dự án"
        title="Thông tin cố định"
        desc="Mọi prompt video và bộ kiểm đọc từ đây. Ghi đè khi trùng nhóm và mục."
        actions={<><Btn icon={History}>Lịch sử thay đổi</Btn><Btn variant="primary" icon={Plus}>Thêm mục</Btn></>}
      />

      <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav className="lg:sticky lg:top-24 lg:self-start">
          <div className="relative mb-3">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm mục…"
              className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-[13px] outline-none placeholder:text-subtle focus:border-accent"
            />
          </div>
          <ul className="space-y-0.5">
            {fixedInfo.map((g) => (
              <li key={g.group}>
                <a
                  href={`#${g.group}`}
                  onClick={() => setActive(g.group)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2 text-[13px] transition ${activeGroup === g.group ? "bg-accent/12 font-medium text-fg" : "text-muted hover:bg-surface-3/60 hover:text-fg"}`}
                >
                  {g.group}
                  <span className="text-[11px] tabular-nums text-subtle">{g.items.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-5">
          {groups.map((g, gi) => (
            <section key={g.group} id={g.group} className="surface reveal scroll-mt-24 overflow-hidden rounded-xl" style={{ "--i": gi + 1 } as React.CSSProperties}>
              <div className="flex items-center justify-between border-b border-line px-5 py-3">
                <h2 className="text-[14px] font-semibold">{g.group}</h2>
                <span className="text-xs text-subtle">{g.items.length} mục</span>
              </div>
              <dl className="divide-y divide-line">
                {g.items.map(([k, v]) => (
                  <div key={k} className="group grid grid-cols-[200px_1fr_auto] items-start gap-4 px-5 py-3 transition hover:bg-surface-2/60">
                    <dt className="pt-0.5 text-[13px] text-muted">{k}</dt>
                    <dd className={`text-[13.5px] ${k === "Lighting" ? "rounded-md bg-surface-2 px-2.5 py-1.5 font-mono text-xs" : ""}`}>{v}</dd>
                    <button className="rounded-md p-1.5 text-subtle opacity-0 transition hover:bg-surface-3 hover:text-fg group-hover:opacity-100" aria-label="Sửa">
                      <Pencil size={14} />
                    </button>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          {groups.length === 0 && <div className="surface rounded-xl p-10 text-center text-muted">Không có mục nào khớp “{q}”.</div>}
        </div>
      </div>
    </Page>
  );
}
