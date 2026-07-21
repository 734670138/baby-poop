# 宝宝上厕所 · 后端服务镜像
# 用途：腾讯云 CloudBase 云托管（CloudBase Run）/ 任意容器平台
# 构建目录（build context）：server/
FROM node:20-alpine

WORKDIR /app

# 先用依赖锁层缓存（仅装生产依赖，pg-mem 等 devDependencies 不进镜像）
COPY package.json ./
RUN npm install --omit=dev

# 拷贝源码（.dockerignore 已排除 node_modules / data.json / 日志）
COPY . .

# CloudBase 云托管会注入 PORT 环境变量；index.js 已支持 process.env.PORT || 3001
# 下面仅作声明，实际监听端口以平台注入的 PORT 为准（控制台「监听端口」填 3000）
EXPOSE 3000

ENV NODE_ENV=production

# 健康检查（CloudBase 控制台也可把健康路径配成 /api/health）
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- "http://localhost:${PORT:-3000}/api/health" >/dev/null 2>&1 || exit 1

CMD ["node", "index.js"]
