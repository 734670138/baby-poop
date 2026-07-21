# 宝宝上厕所 · 后端部署指南

> **推荐方案：腾讯云 CloudBase（云托管 + 托管 PostgreSQL）** —— 不用管服务器、免 nginx/PM2、自动扩缩容、WebSocket 实时双排照常。
> 👉 见 **[CLOUDBASE.md](./CLOUDBASE.md)**，代码零改动即可部署。
>
> 下面这份 **VPS 部署指南**作为备选保留（适合你更想完全自控服务器的情况）。

---

# （备选）VPS 部署指南

> 目标：在你的 Linux VPS 上部署后端（Node + PostgreSQL + Nginx + PM2），供 APK 客户端连接。

## 前置条件

- 一台 Linux VPS（Ubuntu 20.04+ / Debian 10+ 推荐，1 核 1G 即可）
- 一个域名（强烈推荐，用于 HTTPS；无域名可用 IP 但 PWA/APK 体验差）
- SSH 访问权限

## 部署步骤

### 1. 系统依赖安装

```bash
# Node 18+（用 NodeSource 仓库）
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# PostgreSQL 15
sudo apt-get install -y postgresql postgresql-contrib

# Nginx
sudo apt-get install -y nginx

# PM2
sudo npm install -g pm2

# Certbot（Let's Encrypt 免费证书）
sudo apt-get install -y certbot python3-certbot-nginx

# Git
sudo apt-get install -y git

# 防火墙（只开放必要端口）
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```

### 2. 创建数据库与用户

```bash
sudo -u postgres psql <<'SQL'
CREATE USER babypoop WITH PASSWORD 'yourpassword';
CREATE DATABASE babypoop OWNER babypoop;
GRANT ALL PRIVILEGES ON DATABASE babypoop TO babypoop;
SQL
```

### 3. 拉取代码

```bash
sudo mkdir -p /var/www/babypoop
sudo chown $USER:$USER /var/www/babypoop
cd /var/www/babypoop
git clone <你的仓库地址> .
```

### 4. 配置环境变量

> ⚠️ 安全：`server/.env` 与项目根 `.env` 已被 `.gitignore` 忽略，**切勿提交**。`deploy/.env.example` 是模板可提交。

```bash
cp deploy/.env.example .env
nano .env
# 修改 DATABASE_URL（密码与上面一致）、JWT_SECRET（openssl rand -hex 32 生成）
# 生成密钥命令：openssl rand -hex 32
```

### 5. 初始化数据库

```bash
# 建表（幂等，可重复执行）
sudo -u postgres psql -d babypoop -f server/schema.sql

# 安装后端依赖（仅 server，轻量，无需前端/Capacitor；纯后端部署推荐）
cd server && npm install && cd ..

# 迁移老数据（如果 server/data.json 存在；首次新部署可跳过）
node server/migrate.js
```

### 6. 构建前端（可选 · 仅网页版需要）

> 纯 APK 部署**不需要**构建前端——APK 通过 `VITE_API_BASE` 直连你的后端域名。此步仅当你还想在浏览器里用网页版时执行。

```bash
npm run build        # = npm --prefix client install && npm --prefix client run build
# 产物在 client/dist，由后端静态托管（index.js 检测到即自动加载）
```

### 7. 启动服务（PM2）

```bash
pm2 start deploy/ecosystem.config.js --env production
pm2 save
pm2 startup        # 按提示执行返回的命令，开机自启
```

验证：
```bash
curl http://localhost:3001/api/health
# 应返回 {"ok":true,"db":{"ok":true,...},"online":0}
```

### 8. 配置 Nginx

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/babypoop
sudo ln -s /etc/nginx/sites-available/babypoop /etc/nginx/sites-enabled/

# 替换 your-domain.com 为你的实际域名
sudo nano /etc/nginx/sites-available/babypoop

sudo nginx -t          # 测试配置
sudo systemctl reload nginx
```

### 9. 申请 HTTPS 证书

```bash
sudo certbot --nginx -d your-domain.com
# 按提示完成，certbot 会自动改 nginx.conf 加证书路径并配 80→443 重定向
```

验证：浏览器访问 `https://your-domain.com/api/health` 应返回 JSON。

## 日常运维

| 操作 | 命令 |
|------|------|
| 查看日志 | `pm2 logs babypoop` |
| 重启服务 | `pm2 restart babypoop` |
| 停止服务 | `pm2 stop babypoop` |
| 更新代码 | `git pull && (cd server && npm install) && pm2 restart babypoop`（仅前端改动才需先 `npm run build`） |
| 数据库备份 | `pg_dump -U babypoop babypoop > backup.sql` |
| 数据库恢复 | `psql -U babypoop babypoop < backup.sql` |

## 排错

- **WebSocket 连不上**：检查 Nginx 的 `/socket.io/` location 是否有 `Upgrade` / `Connection upgrade` 头和 `proxy_read_timeout 86400s`。
- **502 Bad Gateway**：Node 没起，`pm2 status` 查看，`pm2 logs babypoop` 看错误。
- **数据库连不上**：检查 `.env` 的 `DATABASE_URL`，`sudo -u postgres psql` 验证用户/库是否存在；检查 `pg_hba.conf` 是否允许该用户本地连接。
- **HTTPS 证书过期**：`sudo certbot renew`，certbot 默认装了自动续期定时任务。

## FCM 推送配置（Phase 3 才需要）

等 APK 打包阶段（Phase 3）需要 FCM 时再配：
1. 去 [Firebase Console](https://console.firebase.google.com/) 创建项目
2. 拿到 Server Key 填入 `.env` 的 `FCM_SERVER_KEY`
3. 把 `google-services.json` 放入 `client/android/app/`（Phase 3 指导）
