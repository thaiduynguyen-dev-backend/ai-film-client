import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import CommandPalette from "@/components/CommandPalette";
import { ToastProvider } from "@/components/Toast";
import { ProjectProvider } from "@/lib/store";
import WorkspaceGate from "@/components/WorkspaceGate";
import AuthSync from "@/components/AuthSync";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <ProjectProvider>
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <main className="min-w-0 flex-1"><WorkspaceGate>{children}</WorkspaceGate></main>
        </div>
      </div>
      <CommandPalette />
      <AuthSync />
      </ProjectProvider>
    </ToastProvider>
  );
}
