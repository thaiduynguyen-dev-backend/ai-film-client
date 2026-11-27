import GroupLayout from "@/components/GroupLayout";

export default function ClipLayout({ children }: { children: React.ReactNode }) {
  return <GroupLayout group="clip">{children}</GroupLayout>;
}
