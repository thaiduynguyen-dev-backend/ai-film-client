"use client";

import { useEffect, useState } from "react";

export type Health = {
  ok: boolean;
  db: boolean;
  dbType: string;
  authMode: string;
  r2: boolean;
  arkKey: boolean;
  publicBaseUrl: string | null;
  python: string | null;
  ffmpeg: string | null;
};

/** Trạng thái thật của backend (DB, R2, key BytePlus, Python, FFmpeg), lấy từ /api/health. */
export function useHealth(): { health: Health | null; failed: boolean } {
  const [state, setState] = useState<{ health: Health | null; failed: boolean }>({ health: null, failed: false });
  useEffect(() => {
    let alive = true;
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((h: Health) => { if (alive) setState({ health: h, failed: false }); })
      .catch(() => { if (alive) setState({ health: null, failed: true }); });
    return () => { alive = false; };
  }, []);
  return state;
}
