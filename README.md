# 💩 宝宝上厕所 v1.1

> **一起拉屎，双倍快乐！**
> 记录排便、双排搭子、互相鼓励提醒的轻社交陪伴 App。
> 形态：**Android APK（Capacitor）** + **Node 后端（CloudBase 云托管 + PostgreSQL）**。

---

## v1.1 新增功能

| 模块 | 功能 |
|------|------|
| 🔐 账号体系 | 用户名密码登录，换设备不丢数据与搭子关系 |
| ⏰ 定时提醒 | 每日定时推送"该拉屎啦"（本地通知 + 后端 node-cron + FCM 兜底） |
| 🏅 成就徽章 | 8 种成就（首次打卡/连胜7天/双排启航/屎学家/完美Bristol...），解锁飘屏 |
| 🏆 周排行榜 | 双排搭子间本周打卡 PK，每周一结算胜负 |
| 🎉 新道具 | 庆祝/夺坑/屎力加持/催睡，共 7 种互动道具 |
| 📱 原生 APK | Capacitor 打包，GitHub Actions 云端出包，无需本地 Android SDK |

## 技术架构

- **前端**：React 18 + Vite + Capacitor 6（打包 Android APK）
- **后端**：Node + Express + Socket.IO + PostgreSQL
- **部署**：**腾讯云 CloudBase 云托管 + 托管 PostgreSQL（推荐，代码零改动）**，详见 `deploy/CLOUDBASE.md`；VPS 备选见 `deploy/README.md`
- **APK 构建**：GitHub Actions 云端出包

## 本地开发

需要 Node 18+。**无需安装 PostgreSQL** —— 未配置 `DATABASE_URL` 时后端自动使用 pg-mem 内存库（`server/schema.dev.sql`），`npm run dev` 即可直接联调。

```bash
# 1. 安装依赖（含根目录的 concurrently）
npm run install:all

# 2. 开发模式（前后端同时启动，热更新，pg-mem 内存库）
npm run dev
#   前端: http://localhost:5173 （Vite 代理 /api 与 /socket.io → 3001）
#   后端: http://localhost:3001

# 3.（可选）后端冒烟测试：自动起服务跑通注册/配对/记录/互动/成就/动态/提醒/排行榜全流程
node server/smoke-test.mjs
```

### 连接真实 PostgreSQL（部署或本地用真库）

```bash
# 1. 配置后端环境变量
cp deploy/.env.example server/.env
# 编辑 server/.env 填入 DATABASE_URL 和 JWT_SECRET（openssl rand -hex 32）

# 2. 初始化数据库
psql $DATABASE_URL -f server/schema.sql
node server/migrate.js   # 迁移老 data.json（可选，新部署跳过）
```

> 开发模式（无 `DATABASE_URL`）与生产模式（有 `DATABASE_URL`）由 `server/db.js` 自动切换：
> 前者用 pg-mem + `schema.dev.sql`（去掉 pgcrypto / 部分索引等 pg-mem 不支持的语法），后者用真实 PostgreSQL + `schema.sql`。


## 后端部署

### 推荐：腾讯云 CloudBase（代码零改动）

详见 **`deploy/CLOUDBASE.md`**（云托管容器 + 托管 PostgreSQL，免 nginx/PM2/备份）。

关键步骤：
1. 开通 CloudBase 环境 + 云托管 + 腾讯云 PostgreSQL（同地域）
2. 建库 `babypoop` 并执行 `server/schema.sql` 建表
3. 云托管「代码」部署，构建目录 `server/`、监听端口 `3000`
4. 配环境变量 `DATABASE_URL` / `JWT_SECRET` / `DB_SSL=true` / `NODE_ENV=production`
5. 访问 `https://<云托管域名>/api/health` 验证
6. 把云托管域名填进 GitHub Secrets `VITE_API_BASE`，出 APK

### 备选：VPS

详见 **`deploy/README.md`**（含 PostgreSQL / Nginx / PM2 / Certbot HTTPS 全流程）。

## 构建 Android APK

代码推到 GitHub 后，两种方式：

### 方式 A：GitHub Actions 云端出包（推荐，零本地环境）
1. 在 GitHub 仓库 **Settings → Secrets** 添加 `VITE_API_BASE`（你的后端域名，如 `https://api.example.com`）
2. 进入 **Actions → "Build Android APK" → Run workflow**
3. 构建完成后下载 APK artifact，传到手机安装（需开启"未知来源"）

### 方式 B：本地构建（需 Android Studio）
```bash
cd client
npm run build
npx cap copy android
npx cap open android   # Android Studio 打开 → Build APK
```

## 目录结构

```
baby-poop/
  server/              # 后端：Express + Socket.IO + PostgreSQL
    schema.sql         # 8 张表建表脚本
    db.js              # pg 连接池（含 bigint→number 类型解析）
    store.js           # 数据层（适配器模式，保留签名换 pg 实现）
    auth.js            # JWT + bcryptjs 鉴权中间件
    scheduler.js       # 定时提醒调度（node-cron + computeNextFireAt）
    achievements.js    # 成就规则引擎
    leaderboard.js     # 双排周榜（实时更新 + 每周一结算）
    migrate.js         # data.json → PG 幂等迁移
    index.js           # 入口（REST + Socket.IO + auth）
  client/              # 前端：React + Vite + Capacitor
    src/
      pages/           # Home / Records / Partner / Mine / Achievements
      components/      # LoginForm / ReminderSetter / AchievementBadge / Leaderboard ...
      store.jsx        # 全局状态 + Socket 同步 + 账号登录
      api.js / socket.js
      data.js          # 常量（7 道具 / 8 成就 / 称号系统）
    android/           # Capacitor 生成的 Android 工程
    capacitor.config.json
    .env.production    # VITE_API_BASE（公网后端域名）
  deploy/              # 部署配置
    CLOUDBASE.md / README.md(VPS) / nginx.conf / ecosystem.config.js / .env.example / setup.sh
  cloudbaserc.json     # CloudBase Framework 容器部署配置
  server/Dockerfile    # 后端镜像（云托管/任意容器平台）
  .github/workflows/build-apk.yml   # APK 云端构建流水线
```

## 从 v1.0 升级

1. 部署后端：推荐 CloudBase（按 `deploy/CLOUDBASE.md`）或 VPS（按 `deploy/README.md`）
2. 新部署跳过 `migrate.js`；老用户运行 `node server/migrate.js` 迁移旧数据到 PostgreSQL
3. 推代码到 GitHub，Actions 自动出 APK
4. 下载 APK 安装到手机

## 已知边界

- **FCM 推送依赖 Google 服务**：国内阉割 GMS 的手机后台推送可能收不到，靠本地通知兜底。v2 可接国内厂商推送。
- **APK 为 debug 签名**：v1 内测用，可直接安装；上架应用商店需配置 release 签名。
- **WebSocket 后台断连**：安卓会杀后台进程，App 前台用 Socket 实时同步，后台切 FCM 推送，不依赖长连接保活。
