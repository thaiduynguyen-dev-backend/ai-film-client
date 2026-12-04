import { Suspense } from "react";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import CommandPalette from "@/components/CommandPalette";
import { ToastProvider } from "@/components/Toast";
import { ProjectProvider } from "@/lib/store";
import WorkspaceGate from "@/components/WorkspaceGate";
import AuthSync from "@/components/AuthSync";
import DocSyncGate from "@/components/DocSyncGate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <DocSyncGate>
      <ProjectProvider>
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Suspense fallback={<div className="h-14" />}><Topbar /></Suspense>
          <main className="min-w-0 flex-1"><Suspense fallback={null}><WorkspaceGate>{children}</WorkspaceGate></Suspense></main>
        </div>
      </div>
      <CommandPalette />
      <AuthSync />
      </ProjectProvider>
      </DocSyncGate>
    </ToastProvider>
  );
}
