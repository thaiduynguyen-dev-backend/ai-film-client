import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  /* config options here */
  async redirects() {
    // Link cũ (trước khi gom vào nhóm Chuẩn bị / Clip / Sổ chuẩn) vẫn mở được
    return [
      { source: "/script", destination: "/prepare/script", permanent: false },
      { source: "/assets", destination: "/prepare/assets", permanent: false },
      { source: "/fixed-info", destination: "/prepare/info", permanent: false },
      { source: "/clips", destination: "/clip/edit", permanent: false },
      { source: "/prompts", destination: "/clip/versions", permanent: false },
      { source: "/frames", destination: "/clip/frames", permanent: false },
      { source: "/final-frames", destination: "/clip/confirm", permanent: false },
      { source: "/ledger", destination: "/notes/ledger", permanent: false },
      { source: "/log", destination: "/notes/log", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
