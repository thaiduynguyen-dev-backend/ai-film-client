"use client";

import { Suspense, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Aurora from "./Aurora";
import ParticleField from "./ParticleField";
import MobileNav from "./MobileNav";
import SpendBar from "./SpendBar";
import GlobalSidebar from "./GlobalSidebar";
import WorkspaceShell from "./WorkspaceShell";

/** Trang toàn cục (Trang chủ, Dự án): sidebar gọn kiểu Toonflow. Trang trong dự án: workspace toàn màn hình (Canvas | Tài liệu). */
const GLOBAL = ["/home", "/projects", "/library", "/agent", "/admin", "/usage"];
export const isGlobalPath = (p: string) => GLOBAL.some((g) => p === g || p.startsWith(g + "/"));

export default function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  if (isGlobalPath(path)) {
    return (
      <div className="flex h-dvh overflow-hidden">
        <Aurora />
        <ParticleField />
        <GlobalSidebar />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="sticky top-0 z-30"><MobileNav /><SpendBar /></div>
          <Suspense fallback={null}>{children}</Suspense>
        </main>
      </div>
    );
  }
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
