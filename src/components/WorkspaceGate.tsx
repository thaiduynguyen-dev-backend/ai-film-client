"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileUp, FolderPlus } from "lucide-react";
import { Btn } from "./ui";
import NewProjectDialog from "./NewProjectDialog";
import { useWorkspace } from "@/lib/workspace";
import { useImportedScript } from "@/lib/scriptImport";

/**
 * Không còn dữ liệu mẫu. Cổng chặn các trang phụ thuộc dữ liệu:
 * - Chưa có dự án nào: mời tạo dự án (chỉ trang Tất cả dự án mở được).
 * - Có dự án nhưng tập đang chọn chưa nhập kịch bản: mời nhập kịch bản (trang Tất cả dự án và Nhập kịch bản mở được).
 */
export default function WorkspaceGate({ children }: { children: ReactNode }) {
  const { project, episode, hasProject } = useWorkspace();
  const { stored } = useImportedScript();
  const path = usePathname();
  const [creating, setCreating] = useState(false);

  if (path.startsWith("/projects") || path.startsWith("/guide")) return <>{children}</>;

  if (!hasProject) {
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-[640px] flex-col items-center justify-center px-8 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><FolderPlus size={26} /></div>
        <h1 className="mt-5 text-[24px] font-semibold tracking-tight">Chưa có dự án nào</h1>
        <p className="mt-2 text-[14px] text-muted">Tạo dự án đầu tiên (tên phim, tỉ lệ khung, số tập), rồi nhập kịch bản của tập đầu để bắt đầu.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Btn variant="primary" icon={FolderPlus} onClick={() => setCreating(true)}>Tạo dự án</Btn>
          <Link href="/projects"><Btn>Xem trang Tất cả dự án</Btn></Link>
        </div>
        <NewProjectDialog open={creating} onClose={() => setCreating(false)} />
      </div>
    );
  }

  // Canvas dùng được khi chưa có kịch bản: ném ảnh vào, tạo clip từ ảnh
  if (stored || path.startsWith("/prepare/script") || path.startsWith("/canvas")) return <>{children}</>;

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-[640px] flex-col items-center justify-center px-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><FileUp size={26} /></div>
      <h1 className="mt-5 text-[24px] font-semibold tracking-tight">{project.name} · Tập {episode} chưa có kịch bản</h1>
      <p className="mt-2 text-[14px] text-muted">
        Bắt đầu bằng cách nhập kịch bản của tập này (file xlsx do skill dựng phim ver 35 xuất). Sau đó tool liệt kê tài sản cần ảnh, giọng, rồi tới prompt và clip.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Link href="/prepare/script"><Btn variant="primary" icon={FileUp}>Nhập kịch bản</Btn></Link>
      </div>
      <p className="mt-6 text-[12px] text-subtle">Dự án và tập bạn chọn được nhớ trong trình duyệt này.</p>
    </div>
  );
}
