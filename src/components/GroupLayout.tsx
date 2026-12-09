import { Suspense, type ReactNode } from "react";
import SectionTabs from "./SectionTabs";
import type { Group } from "@/lib/nav";

/** Khung chung của một nhóm trang: Clip có thanh tab dính phía trên, các nhóm khác dùng cây tài liệu. */
export default function GroupLayout({ group, children }: { group: Group; children: ReactNode }) {
  return (
    <>
      {/* Chuẩn bị và Sổ chuẩn đã có cây tài liệu bên trái; riêng Clip giữ thanh tab vì có bộ chọn clip */}
      {group === "clip" && (
        <Suspense fallback={<div className="sticky top-0 z-20 h-12 border-b border-line bg-bg/80" />}>
          <SectionTabs group={group} />
        </Suspense>
      )}
      <Suspense fallback={null}>{children}</Suspense>
    </>
  );
}
