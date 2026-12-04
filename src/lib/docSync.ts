"use client";

/* =====================================================================
   ĐỒNG BỘ DỮ LIỆU DỰ ÁN LÊN MÁY CHỦ (database).
   Các nơi trong tool (kịch bản đã nhập, Canvas, kết quả chạy clip, khung hình, phiên bản prompt, cắt video, dự án và tập)
   vẫn đọc ghi localStorage như trước để giao diện phản hồi ngay. Lớp này:
   - lúc mở tool: kéo dữ liệu từ máy chủ về (máy chủ là bản gốc); dữ liệu chỉ có ở trình duyệt thì đẩy lên (di chuyển lần đầu);
   - khi có thay đổi: tự ghi lên máy chủ sau ~1 giây;
   - cứ 15 giây hỏi máy chủ có bản mới hơn từ nơi khác không.
   Dữ liệu riêng của từng máy (chế độ gửi thật, thu gọn thanh bên, giao diện sáng tối, phiên đăng nhập) KHÔNG đồng bộ.
   ===================================================================== */

const SYNC = /^afs-(workspace|import|runs|canvas|store|trims|skill)(:|$)/;
const META_KEY = "afs-sync-meta";
const BACKUP_PREFIX = "afs-backup:";
const FLUSH_MS = 1200;
const POLL_MS = 15_000;

type Meta = Record<string, { rev: number; hash: string }>;
type ServerDoc = { scope: string; rev: number; updatedAt: string; data?: string };
export type SyncState = "idle" | "saving" | "saved" | "error" | "offline";

/** Lỗi HTTP từ máy chủ. 4xx (trừ 408/429) là lỗi vĩnh viễn: thử lại cũng không khỏi nên không lặp mãi. */
class HttpFail extends Error {
  constructor(readonly status: number) { super(`HTTP ${status}`); }
  get permanent() { return this.status >= 400 && this.status < 500 && this.status !== 408 && this.status !== 429; }
}

const hash = (s: string) => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${h}:${s.length}`;
};

let origSet: (k: string, v: string) => void;
let origRemove: (k: string) => void;
let started: Promise<SyncState> | null = null;
let state: SyncState = "idle";
let pending = 0;
const dirty = new Set<string>();
const gone = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let flushing = false;
const listeners = new Set<() => void>();
let backoff = 0;

const setState = (s: SyncState) => {
  state = s;
  listeners.forEach((l) => l());
};
export const syncSubscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
};
export const syncSnapshot = () => `${state}|${pending}`;

const readMeta = (): Meta => {
  try { return JSON.parse(localStorage.getItem(META_KEY) ?? "{}") as Meta; } catch { return {}; }
};
const writeMeta = (m: Meta) => { try { origSet.call(localStorage, META_KEY, JSON.stringify(m)); } catch { /* đầy bộ nhớ: bỏ qua */ } };

const api = async (path: string, init?: RequestInit, ms = 15_000) => {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(path, { ...init, signal: ctl.signal, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  } finally {
    clearTimeout(t);
  }
};

const notify = (key: string, value: string | null) => {
  try { window.dispatchEvent(new StorageEvent("storage", { key, newValue: value, storageArea: localStorage })); } catch { /* trình duyệt cũ */ }
};

/** Ghi bản máy chủ vào localStorage mà không kích hoạt đẩy ngược lên */
const applyRemote = (doc: ServerDoc, meta: Meta) => {
  if (doc.data == null) return;
  origSet.call(localStorage, doc.scope, doc.data);
  meta[doc.scope] = { rev: doc.rev, hash: hash(doc.data) };
  notify(doc.scope, doc.data);
};

async function pushKey(key: string, meta: Meta, keepalive = false): Promise<void> {
  const value = localStorage.getItem(key);
  if (value === null) {
    const r = await api(`/api/docs?scope=${encodeURIComponent(key)}`, { method: "DELETE", keepalive });
    if (!r.ok) throw new HttpFail(r.status);
    delete meta[key];
    return;
  }
  const r = await api("/api/docs", { method: "PUT", body: JSON.stringify({ scope: key, data: value }), keepalive });
  if (!r.ok) throw new HttpFail(r.status);
  const j = (await r.json()) as ServerDoc;
  meta[key] = { rev: j.rev, hash: hash(value) };
}

async function flush(keepalive = false) {
  if (flushing) return;
  flushing = true;
  try {
    if (!dirty.size && !gone.size) return;
    setState("saving");
    const meta = readMeta();
    let failed = false;
    for (const key of [...dirty, ...gone]) {
      try {
        await pushKey(key, meta, keepalive);
        dirty.delete(key);
        gone.delete(key);
      } catch (e) {
        if (e instanceof HttpFail && e.permanent) {
          // Máy chủ từ chối hẳn khóa này: bỏ khỏi hàng đợi để không lặp mãi, báo một lần trong console
          dirty.delete(key);
          gone.delete(key);
          console.warn(`[docSync] Máy chủ từ chối lưu "${key}" (${e.status}); bỏ qua khóa này.`);
        } else {
          failed = true;
        }
      }
      pending = dirty.size + gone.size;
    }
    writeMeta(meta);
    pending = dirty.size + gone.size;
    setState(failed ? "error" : "saved");
    if (failed) {
      // Thử lại với khoảng chờ tăng dần: 5s, 10s, 20s… tối đa 60s
      backoff = Math.min(60_000, backoff ? backoff * 2 : 5000);
      timer = setTimeout(() => void flush(), backoff);
    } else {
      backoff = 0;
    }
  } finally {
    flushing = false;
  }
}

const schedule = () => {
  pending = dirty.size + gone.size;
  setState("saving");
  clearTimeout(timer);
  timer = setTimeout(() => void flush(), FLUSH_MS);
};

async function hydrate(): Promise<void> {
  const r = await api("/api/docs?prefix=afs-", undefined, 10_000);
  if (!r.ok) throw new Error(`docs ${r.status}`);
  const list = (await r.json()) as ServerDoc[];
  const meta = readMeta();
  const server = new Map(list.map((d) => [d.scope, d]));
  const toPush: string[] = [];

  for (const d of list) {
    if (!SYNC.test(d.scope) || d.data == null) continue;
    const local = localStorage.getItem(d.scope);
    if (local === null) { applyRemote(d, meta); continue; }
    if (local === d.data) { meta[d.scope] = { rev: d.rev, hash: hash(local) }; continue; }
    const m = meta[d.scope];
    const localChanged = !m || m.hash !== hash(local);
    const serverNewer = !m || m.rev < d.rev;
    if (localChanged && !serverNewer) toPush.push(d.scope); // sửa khi mất kết nối: đẩy lên
    else if (!localChanged) applyRemote(d, meta); // máy chủ mới hơn
    else {
      // Cả hai cùng đổi: lấy bản máy chủ, giữ bản trên máy này để khôi phục khi cần
      try { origSet.call(localStorage, BACKUP_PREFIX + d.scope, local); } catch { /* bỏ qua */ }
      applyRemote(d, meta);
    }
  }

  // Dữ liệu chỉ có ở trình duyệt này hoặc máy chủ mất dữ liệu: đẩy lên lại, không bao giờ xóa dữ liệu trên máy này
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !SYNC.test(k) || server.has(k)) continue;
    if ((localStorage.getItem(k) ?? "") !== "") toPush.push(k);
  }
  for (const k of toPush) dirty.add(k);
  writeMeta(meta);
  if (toPush.length) await flush();
}

async function poll() {
  if (dirty.size || gone.size || flushing) return;
  try {
    const r = await api("/api/docs?prefix=afs-&meta=1", undefined, 8000);
    if (!r.ok) return;
    const list = (await r.json()) as ServerDoc[];
    const meta = readMeta();
    let changed = false;
    for (const d of list) {
      if (!SYNC.test(d.scope) || dirty.has(d.scope)) continue;
      if ((meta[d.scope]?.rev ?? 0) >= d.rev) continue;
      const one = await api(`/api/docs/one?scope=${encodeURIComponent(d.scope)}`);
      if (!one.ok) continue;
      applyRemote((await one.json()) as ServerDoc, meta);
      changed = true;
    }
    if (changed) writeMeta(meta);
    if (state === "offline" || state === "error") setState("saved");
  } catch {
    /* mất mạng thoáng qua */
  }
}

/** Gọi một lần khi mở tool. Trả "offline" nếu không nói chuyện được với máy chủ (tool vẫn chạy bằng dữ liệu trên máy). */
export function initDocSync(): Promise<SyncState> {
  if (started) return started;
  started = (async () => {
    origSet = Storage.prototype.setItem as unknown as (k: string, v: string) => void;
    origRemove = Storage.prototype.removeItem as unknown as (k: string) => void;
    let ok = true;
    try {
      await hydrate();
    } catch {
      ok = false;
    }

    // Từ đây mọi thay đổi vào khóa của dự án đều được đẩy lên máy chủ
    Storage.prototype.setItem = function (k: string, v: string) {
      origSet.call(this, k, v);
      if (this === localStorage && SYNC.test(k)) { gone.delete(k); dirty.add(k); schedule(); }
    };
    Storage.prototype.removeItem = function (k: string) {
      origRemove.call(this, k);
      if (this === localStorage && SYNC.test(k)) { dirty.delete(k); gone.add(k); schedule(); }
    };
    window.addEventListener("pagehide", () => { if (dirty.size || gone.size) void flush(true); });
    window.addEventListener("online", () => { if (dirty.size || gone.size) void flush(); });
    setInterval(() => void poll(), POLL_MS);
    setState(ok ? "saved" : "offline");
    if (!ok) {
      // Mở lại kết nối sau: khóa nào đã đổi trong lúc offline vẫn được đẩy khi người dùng sửa tiếp; thử đồng bộ lại sau 20 giây
      setTimeout(() => { void hydrate().then(() => setState("saved")).catch(() => undefined); }, 20_000);
    }
    return state;
  })();
  return started;
}
