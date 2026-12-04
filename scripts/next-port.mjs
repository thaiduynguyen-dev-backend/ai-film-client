// Chạy `next dev|start` với cổng lấy từ PORT trong .env.local / .env (Next tự đọc .env quá muộn nên bỏ qua PORT).
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";

const mode = process.argv[2] ?? "dev";
let port = process.env.PORT;
for (const f of [".env.local", ".env"]) {
  if (port) break;
  try {
    const m = /^\s*PORT\s*=\s*(\d+)/m.exec(readFileSync(f, "utf8"));
    if (m) port = m[1];
  } catch { /* không có file thì thôi */ }
}
const args = ["next", mode, ...(port ? ["-p", port] : [])];
console.log(`> next ${mode} trên cổng ${port ?? "3000 (mặc định)"}`);
spawn("npx", args, { stdio: "inherit", shell: true }).on("exit", (c) => process.exit(c ?? 0));
