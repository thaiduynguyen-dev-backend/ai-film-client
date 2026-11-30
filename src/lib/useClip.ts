"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEpisode } from "./episode";

/**
 * Clip đang làm việc, lấy từ URL (?clip=T1C03). Dùng URL làm nguồn sự thật nên:
 * đổi tab vẫn giữ clip, nút Back hoạt động, và link có thể gửi cho đồng nghiệp.
 * Cần nằm trong <Suspense> vì dùng useSearchParams.
 */
export function useClipParam(): [string, (id: string) => void] {
  const sp = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { clips } = useEpisode();
  const raw = sp.get("clip");
  // Mặc định là clip đầu của tập; chưa có clip nào thì trả chuỗi rỗng
  const clip = raw && clips.some((c) => c.id === raw) ? raw : (clips[0]?.id ?? "");

  const setClip = (id: string) => {
    const q = new URLSearchParams(sp.toString());
    q.set("clip", id);
    q.delete("shot");
    q.delete("v");
    router.replace(`${pathname}?${q.toString()}`, { scroll: false });
  };
  return [clip, setClip];
}
