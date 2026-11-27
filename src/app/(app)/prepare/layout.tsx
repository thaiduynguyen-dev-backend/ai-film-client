import GroupLayout from "@/components/GroupLayout";

export default function PrepareLayout({ children }: { children: React.ReactNode }) {
  return <GroupLayout group="prepare">{children}</GroupLayout>;
}
