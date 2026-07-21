// 宝宝上厕所 · PM2 进程配置
// 用法：pm2 start deploy/ecosystem.config.js --env production
// 持久化：pm2 save && pm2 startup
// 注意：PM2 用 CommonJS 格式（不是 ESM），故此处用 module.exports

module.exports = {
  apps: [
    {
      name: 'babypoop',
      script: 'server/index.js',
      cwd: __dirname + '/..',           // 项目根（含 server/ client/）
      instances: 1,                      // Socket.IO 单实例（多实例需 Redis adapter）
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '300M',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      env_file: '.env',                  // 从项目根 .env 读取 DATABASE_URL / JWT_SECRET 等
      out_file: 'logs/out.log',
      error_file: 'logs/err.log',
      merge_logs: true,
      time: true,
    },
  ],
};
