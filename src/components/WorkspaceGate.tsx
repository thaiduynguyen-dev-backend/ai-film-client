"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FileUp, Undo2 } from "lucide-react";
import { Btn } from "./ui";
import { useToast } from "./Toast";
import { useWorkspace } from "@/lib/workspace";

/**
 * Chỉ Reverse · T1 hiện có dữ liệu mẫu. Dự án hoặc tập khác hiện trang trống có hướng dẫn,
 * thay vì giả vờ có dữ liệu của phim khác.
 */
export default function WorkspaceGate({ children }: { children: ReactNode }) {
  const { project, episode, hasData, select } = useWorkspace();
  const toast = useToast();
  const path = usePathname();
  // Trang Tất cả dự án luôn mở được, dù dự án đang chọn chưa có dữ liệu
  if (hasData || path.startsWith("/projects")) return <>{children}</>;

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-[640px] flex-col items-center justify-center px-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><FileUp size={26} /></div>
      <h1 className="mt-5 text-[24px] font-semibold tracking-tight">{project.name} · Tập {episode} {project.sample ? "là dữ liệu mẫu" : "chưa có dữ liệu"}</h1>
      <p className="mt-2 text-[14px] text-muted">
        {project.sample
          ? "Đây là dự án mẫu: chỉ có số liệu tổng quan để xem bố cục ở trang Tất cả dự án. Chi tiết từng tập sẽ có khi nối với backend."
          : "Bắt đầu bằng cách nhập kịch bản của tập này (file KB-TAP hoặc xlsx). Sau đó tool sẽ liệt kê tài sản cần ảnh, giọng, rồi tới prompt và clip."}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Btn variant="primary" icon={FileUp} onClick={() => toast({ title: "Chưa nối backend", desc: "Nhập kịch bản thật cần backend. Hiện chỉ có dữ liệu mẫu của Reverse · T1.", tone: "info" })}>
          Nhập kịch bản
        </Btn>
        <Btn icon={Undo2} onClick={() => select("reverse", "T1")}>Quay lại Reverse · T1 (dữ liệu mẫu)</Btn>
      </div>
      <p className="mt-6 text-[12px] text-subtle">Dự án và tập bạn chọn được nhớ trong trình duyệt này.</p>
    </div>
  );
}
