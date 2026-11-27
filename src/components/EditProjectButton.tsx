"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Btn } from "./ui";
import EditProjectDialog from "./EditProjectDialog";
import { useWorkspace } from "@/lib/workspace";

/** Nút "Sửa dự án" cho dự án đang chọn (đặt ở đầu trang Tổng quan). */
export default function EditProjectButton() {
  const { project } = useWorkspace();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn icon={Pencil} onClick={() => setOpen(true)}>Sửa dự án</Btn>
      <EditProjectDialog projectId={open ? project.id : null} onClose={() => setOpen(false)} />
    </>
  );
}
