import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Cấu hình tối thiểu: không dùng incremental cache (app chưa có ISR).
export default defineCloudflareConfig();
