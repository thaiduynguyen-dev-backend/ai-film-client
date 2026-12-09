"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import GlobalSidebar from "./GlobalSidebar";
import WorkspaceShell from "./WorkspaceShell";

/** Trang toàn cục (Trang chủ, Dự án): sidebar gọn kiểu Toonflow. Trang trong dự án: workspace toàn màn hình (Canvas | Tài liệu). */
const GLOBAL = ["/home", "/projects", "/library", "/agent"];
export const isGlobalPath = (p: string) => GLOBAL.some((g) => p === g || p.startsWith(g + "/"));

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (isGlobalPath(path)) {
    return (
      <div className="flex min-h-screen">
        <GlobalSidebar />
        <main className="min-w-0 flex-1"><Suspense fallback={null}>{children}</Suspense></main>
      </div>
    );
  }
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
