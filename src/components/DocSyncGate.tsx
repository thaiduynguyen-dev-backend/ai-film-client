"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { initDocSync, syncSnapshot, syncSubscribe } from "@/lib/docSync";

/** Chờ kéo dữ liệu dự án từ máy chủ về trước khi vẽ giao diện, để không ghi đè dữ liệu bằng bản trống. */
export default function DocSyncGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void initDocSync().then(() => { if (alive) setReady(true); });
    return () => { alive = false; };
  }, []);
  const snap = useSyncExternalStore(syncSubscribe, syncSnapshot, () => "idle|0");
  const [st, n] = snap.split("|");

  if (!ready) return <div className="flex min-h-screen items-center justify-center text-[13px] text-muted">Đang tải dữ liệu dự án…</div>;
  return (
    <>
      {children}
      {(st === "saving" || st === "error" || st === "offline") && (
        <div
          role="status"
          className={`fixed bottom-3 left-3 z-[60] rounded-full px-3 py-1 text-[11.5px] font-medium shadow-sm ring-1 ${st === "saving" ? "bg-surface text-muted ring-line" : "bg-err/10 text-err ring-err/30"}`}
          title={st === "saving" ? "Đang ghi thay đổi lên máy chủ" : "Chưa ghi được lên máy chủ. Dữ liệu vẫn nằm trong trình duyệt và sẽ tự thử lại."}
        >
          {st === "saving" ? `Đang lưu lên máy chủ…${Number(n) > 1 ? ` (${n})` : ""}` : st === "offline" ? "Chưa nối được máy chủ · dữ liệu đang chỉ nằm trên máy này" : "Lỗi lưu lên máy chủ · sẽ tự thử lại"}
        </div>
      )}
    </>
  );
}
