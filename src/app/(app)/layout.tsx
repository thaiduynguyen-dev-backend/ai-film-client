import AppShell from "@/components/AppShell";
import CommandPalette from "@/components/CommandPalette";
import { ToastProvider } from "@/components/Toast";
import { ConfirmProvider } from "@/components/ConfirmDialog";
import { ProjectProvider } from "@/lib/store";
import DocSyncGate from "@/components/DocSyncGate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <ConfirmProvider>
      <DocSyncGate>
      <ProjectProvider>
      <AppShell>{children}</AppShell>
      <CommandPalette />
      </ProjectProvider>
      </DocSyncGate>
      </ConfirmProvider>
    </ToastProvider>
  );
}
