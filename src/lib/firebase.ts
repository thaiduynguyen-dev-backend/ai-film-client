/* =====================================================================
   Đăng nhập Google qua Firebase (chạy ở trình duyệt).
   - GOOGLE_MODE bật bằng NEXT_PUBLIC_AUTH_MODE=google. Mặc định là mock (không cần backend).
   - Luồng: mở cửa sổ Google → lấy ID token → gửi /api/auth/session → backend kiểm token, chỉ cho email
     có trong danh sách, rồi đặt cookie phiên httpOnly.
   ===================================================================== */
import { getApp, getApps, initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth, onAuthStateChanged, onIdTokenChanged, signInWithPopup, signOut, type Auth, type User } from "firebase/auth";

export const GOOGLE_MODE = process.env.NEXT_PUBLIC_AUTH_MODE === "google";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export function firebaseAuth(): Auth {
  const app = getApps().length ? getApp() : initializeApp(config);
  return getAuth(app);
}

/** Mở cửa sổ chọn tài khoản Google, trả về ID token. Ném lỗi có `code` của Firebase nếu bị hủy hoặc chặn popup. */
export async function signInWithGoogle(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const cred = await signInWithPopup(firebaseAuth(), provider);
  return cred.user.getIdToken();
}

/** Người dùng Firebase hiện có (khôi phục khi mở lại trang) hoặc null. */
export function watchAuth(cb: (u: User | null) => void) {
  return onAuthStateChanged(firebaseAuth(), cb);
}

/** Chạy mỗi khi Firebase làm mới ID token (khoảng mỗi giờ). */
export function watchToken(cb: (u: User | null) => void) {
  return onIdTokenChanged(firebaseAuth(), cb);
}

export async function firebaseSignOut() {
  try { await signOut(firebaseAuth()); } catch { /* chưa đăng nhập Firebase thì bỏ qua */ }
}

/** Đổi ID token lấy cookie phiên ở backend (qua cầu /api của Next.js). */
export async function exchangeSession(idToken: string): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  try {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (res.ok) return { ok: true };
    const data = await res.json().catch(() => ({}));
    const m = Array.isArray(data.message) ? data.message.join(", ") : data.message ?? data.error;
    return { ok: false, status: res.status, message: m || "Sign-in failed." };
  } catch {
    return { ok: false, status: 0, message: "Cannot reach the server. Please try again." };
  }
}
