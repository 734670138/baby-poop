# 宝宝上厕所 · 部署到腾讯云 CloudBase（推荐方案）

> 架构：**安卓 APK（Capacitor） → CloudBase 云托管（容器，跑我们的 Node 后端） → 腾讯云 PostgreSQL（托管数据库）**
>
> 优点：不用管服务器、不用配 nginx/PM2、不用手动备份；WebSocket 实时双排、定时提醒、账号体系全部照常（代码零改动）。

```
你的安卓手机 (APK, VITE_API_BASE=云托管域名)
      │  HTTPS + WebSocket(/socket.io)
      ▼
┌─────────────────────────────────────────────┐
│  CloudBase 云托管 (CloudBase Run)            │
│   └─ 容器：我们的 Node 服务 (Express+Socket) │
│        │  DATABASE_URL (内网/SSL)            │
│        ▼                                     │
│  腾讯云数据库 PostgreSQL (托管, 自动备份)    │
└─────────────────────────────────────────────┘
```

---

## 0. 前置准备

1. 注册/登录 [腾讯云控制台](https://console.cloud.tencent.com/)。
2. 开通 **CloudBase（云开发）**：新建一个环境（选「按量计费」或「包年包月」，新手有免费额度）。记下 **环境 ID**（形如 `baby-poop-1a2b3c`）。
3. 在该环境里开通 **云托管（CloudBase Run）**：云托管是独立计费项，但和 CloudBase 同一控制台，新用户有免费额度（每月一定量的 CPU/内存/流量）。
4. 开通 **云数据库 PostgreSQL（TencentDB for PostgreSQL）**：在「云数据库」→「PostgreSQL」新建实例，**地域务必和 CloudBase 环境一致**（如「上海」），否则内网不通、还要走公网花钱。新用户有免费试用实例。

> 说明：为什么还要单独开 PostgreSQL？CloudBase 自带的「云数据库」是 NoSQL 文档库，而我们后端是 PostgreSQL 写的。用托管的 PostgreSQL 可以**原样复用全部已验证代码**，省掉重写数据层的风险。它也是托管的、自动备份，管理成本极低。

---

## 1. 创建 PostgreSQL 数据库与数据表

### 1.1 建实例 + 确认数据库名
- 在 CloudBase 控制台开通 **SQL 型数据库（PostgreSQL）**，选择按量计费（新用户有免费额度），**地域务必和云托管一致**（如「上海」）。
- CloudBase 的 SQL 型数据库通常是**单库实例**，控制台提供的是当前库的管理视图，**不需要也不支持再新建一个 `babypoop` 数据库**。直接用实例默认的数据库即可（默认库名常见为 `postgres` 或与实例名一致）。
- 若不确定当前库名，在「SQL 编辑器」执行：
  ```sql
  SELECT current_database();
  ```
- 记下**连接地址**（形如 `xxx.db.cloudbase-pg.internal:5432` 或 `xxx.pg.rds.tencentdc.com:5432`）和**数据库名**——云托管和数据库同地域时优先走内网，免费且安全。

### 1.2 建表（执行 schema.sql）
两种方式任选其一：

**方式 A：本地 psql 连上去执行**
```bash
# 用内网地址（需你的机器能连内网；若不行用外网地址）
# 把 <dbname> 换成你的实际库名（通常是 postgres 或实例名）
psql "host=xxx.pg.rds.tencentdc.com port=5432 dbname=<dbname> user=root password=你的密码 sslmode=require" \
  -f server/schema.sql
```

**方式 B：CloudBase 控制台「SQL 编辑器」**
- 打开实例 → **SQL 编辑器** → 粘贴 `server/schema.sql` 全文 → 执行。
- 表会建在 CloudBase 提供的默认数据库里，无需也不能切换库。

> `schema.sql` 用 `gen_random_uuid()`（PG 13+ 内置），无需 `pgcrypto` 扩展，新建实例直接可用。

---

## 2. 部署后端到云托管

### 方式 A：控制台「代码」部署（最省心，推荐）

1. 进入 CloudBase 环境 → **云托管** → **新建服务**，服务名 `babypoop-server`。
2. 部署方式选 **「代码」**（代码源选 **GitHub**，授权并选中你的仓库 `baby-poop`）。
3. 关键配置：
   - **分支**：`main`（或你推代码的分支）
   - **构建目录**：`server`（Dockerfile 在 server/ 下）
   - **Dockerfile**：留空（默认用 `server/Dockerfile`）
   - **监听端口**：`3000`
   - **环境变量**（见第 3 步）
4. 点击「部署」，CloudBase 会自动拉代码 → 构建镜像 → 启动容器。首次构建约 2~5 分钟。

> 关联 GitHub 后，以后**每次推代码到该分支，云托管可自动重新部署**（在「部署设置」里开启「代码更新自动部署」）。

### 方式 B：CloudBase Framework（用 cloudbaserc.json）

仓库根已提供 `cloudbaserc.json`（使用 `@cloudbase/framework-plugin-container`）。本地执行：

```bash
npm i -g @cloudbase/cli
tcb login
tcb framework deploy --envId <你的环境ID>
```

会按 `cloudbaserc.json` 把 `server/` 目录构建为容器并部署到云托管。

---

## 3. 配置环境变量

在云托管服务 → **「服务配置 / 环境变量」** 中添加：

| 变量名 | 值 | 说明 |
|--------|----|------|
| `DATABASE_URL` | `postgres://用户名:密码@地址:5432/<实际数据库名>` | CloudBase SQL 连接串（**不要带 `?sslmode=require`**；库名用实例默认库，不是 babypoop） |
| `JWT_SECRET` | `openssl rand -hex 32` 生成的 64 位十六进制串 | 账号 JWT 签名密钥，**务必随机且保密** |
| `DB_SSL` | `false` | CloudBase SQL 型数据库实例默认不接受 SSL 连接 |
| `NODE_ENV` | `production` | 关闭 pg-mem 开发模式、走真实 PostgreSQL |

> ⚠️ 不要在这些变量里填 `PORT`——云托管会自动注入 `PORT`，我们的 `index.js` 已读取。

保存后**重启服务**使环境变量生效。

---

## 4. 验证服务上线

1. 云托管服务详情里有**默认域名**（形如 `https://babypoop-server-xxx.ap-shanghai.run.tcloudbase.com`）。
2. 浏览器打开 `https://<默认域名>/api/health`，应返回类似：
   ```json
   { "ok": true, "db": { "ok": true, "mode": "postgres" }, "time": 1718888888888 }
   ```
   若 `db.ok:false` 说明 `DATABASE_URL` 或 `DB_SSL` 配错，检查第 1、3 步。
3. 控制台健康检查配 `/api/health`，确认容器状态「健康」。

---

## 5. 拿到域名 → 出 APK

记下第 4 步的**云托管默认域名**，它就是 APK 的接口地址：

- 去 GitHub 仓库 **Settings → Secrets → Actions**，新建仓库密钥：
  - `VITE_API_BASE` = `https://<默认域名>`（**不要带结尾斜杠**）
- 触发 `.github/workflows/build-apk.yml`（手动 Run workflow），跑完在 Artifacts 下载 `app-debug.apk`，装到安卓手机。

> APK 内的 `api.js` 会以 `VITE_API_BASE` 为基地址请求 `/api/*` 并连接 `/socket.io`，与云托管完全兼容。

---

## 6. （可选）自定义域名 + HTTPS

云托管默认域名已是 `https://`。若想用自己的域名（如 `api.baobao.com`）：
- 云托管 → **「自定义域名」** → 添加域名 → 按提示在 DNS 解析里加 CNAME → 平台自动签发 HTTPS 证书。
- 然后把 `VITE_API_BASE` 改成你的自定义域名，重新出一次 APK。

---

## 7. 常见问题 / 踩坑

- **WebSocket 实时双排连不上？** 云托管默认支持 WS 升级，无需特殊配置。若用自定义域名，确认 DNS CNAME 已生效且证书有效。前端日志看 Socket.IO 是否 `connected`。
- **CORS 跨域？** 后端已 `app.use(cors())` 全开，APK/网页都不会被拦。
- **PostgreSQL 连不上 / 报 `The server does not support SSL connections`？** CloudBase SQL 型数据库实例默认**不支持 SSL**，请把 `DB_SSL` 设为 `false`，并**删除 `DATABASE_URL` 里的 `?sslmode=require`**，然后重新部署。如果是云数据库 TencentDB for PostgreSQL（非 CloudBase SQL 型），通常要求 SSL，此时 `DB_SSL=true` 并保留 `sslmode=require`。
- **容器一直「部署中 / 启动失败」？** 看构建日志：多半是 `DATABASE_URL` 缺失导致健康检查失败，或 Dockerfile 构建出错。先确保环境变量已填再部署。
- **费用？** 云托管按量（CPU/内存/流量），小流量基本在免费额度内；PostgreSQL 新用户有免费实例，超出后约 ¥50~100/月。比自建 VPS 省心，且自动扩缩容。

---

## 8. 日常更新

```bash
git push origin main        # 若已开「代码更新自动部署」，云托管自动重建
# 否则：云托管控制台 → 该服务 → 「重新部署」
```

无需 SSH、无需 nginx、无需手动迁移（表结构稳定后只增量加字段，改 `schema.sql` 后在 PostgreSQL 控制台补执行即可）。
