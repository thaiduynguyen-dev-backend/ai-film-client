// pm2: hai app, một cho dev, một cho production. Cổng lấy từ biến PORT do workflow đặt lúc reload.
const base = {
  script: "node_modules/next/dist/bin/next",
  args: "start",
  cwd: __dirname,
  instances: 1,
  exec_mode: "fork",
  autorestart: true,
  max_memory_restart: "700M",
  time: true,
};

module.exports = {
  apps: [
    { ...base, name: "afs-web-dev", env_development: { NODE_ENV: "production" } },
    { ...base, name: "afs-web-prod", env_production: { NODE_ENV: "production" } },
  ],
};
