import { Suspense, type ReactNode } from "react";
import SectionTabs from "./SectionTabs";
import type { Group } from "@/lib/nav";

/** Khung chung của một mục có nhiều tab: thanh tab dính phía trên, nội dung bên dưới. */
export default function GroupLayout({ group, children }: { group: Group; children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="sticky top-14 z-20 h-12 border-b border-line bg-bg/80" />}>
        <SectionTabs group={group} />
      </Suspense>
      <Suspense fallback={null}>{children}</Suspense>
    </>
  );
}
