import GroupLayout from "@/components/GroupLayout";

export default function NotesLayout({ children }: { children: React.ReactNode }) {
  return <GroupLayout group="notes">{children}</GroupLayout>;
}
