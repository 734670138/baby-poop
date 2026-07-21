# 宝宝上厕所 · VPS 部署傻瓜式清单（复制粘贴执行）

> 适用：你自己的 Linux VPS（Ubuntu 20.04+ / Debian 10+，1 核 1G 即可）。
> 目标：把后端跑起来，APK 就能连上。
> 全部命令假设你已 `ssh` 登录 VPS，且是 root（或命令前加 `sudo`）。

---

## 0. 准备（在你本机/终端做）

1. 在 VPS 控制台**开放安全组/防火墙端口**：`22`(SSH)、`80`、`443`。
2. 准备一个**域名**并解析 A 记录到 VPS 公网 IP（HTTPS 必须；纯测试可用 IP，但 APK 直连 IP 也行）。
3. 把代码推到 GitHub（参考下一步的 git 流程），然后在 VPS 上 clone：

```bash
sudo mkdir -p /var/www/babypoop
sudo chown $USER:$USER /var/www/babypoop
cd /var/www/babypoop
git clone <你的仓库地址> .
```

---

## 1. 一键自动部署（推荐）

脚本会：装 Node/PostgreSQL/Nginx/PM2/Certbot → 建库建用户 → 生成 `.env`（随机密码+密钥）→ 装后端依赖 → 启动 PM2 → 开防火墙。
nginx 反代和 HTTPS 证书留给第 3、4 步手动做（涉及域名）。

```bash
sudo bash deploy/setup.sh
```

运行时会问你「域名」和「是否构建网页版前端」。APK 模式选 `n` 跳过前端构建即可。

脚本跑完会打印数据库密码和 JWT 密钥，请记好。

---

## 2. 手动分步部署（不用脚本时）

### 2.1 系统依赖
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs postgresql postgresql-contrib nginx git ufw
sudo npm install -g pm2
sudo apt-get install -y certbot python3-certbot-nginx

# 防火墙只开必要端口
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw --force enable
```

### 2.2 建库建用户
```bash
sudo -u postgres psql <<'SQL'
CREATE USER babypoop WITH PASSWORD '你的强密码';
CREATE DATABASE babypoop OWNER babypoop;
GRANT ALL PRIVILEGES ON DATABASE babypoop TO babypoop;
SQL
```

### 2.3 建表（幂等，可重复跑）
```bash
sudo -u postgres psql -d babypoop -f server/schema.sql
```

### 2.4 环境变量
```bash
cp deploy/.env.example .env
# 编辑 .env，至少改这两项：
#   DATABASE_URL=postgres://babypoop:你的强密码@localhost:5432/babypoop
#   JWT_SECRET=<运行: openssl rand -hex 32>
nano .env
```

### 2.5 装后端依赖（仅后端，轻量）
```bash
cd server && npm install && cd ..
```

### 2.6 （可选）构建网页版前端
```bash
# 仅当你想在浏览器也能用网页版时执行；纯 APK 部署可跳过
npm run build
```

### 2.7 启动 PM2
```bash
pm2 start deploy/ecosystem.config.js --env production
pm2 save
pm2 startup   # 按提示执行它返回的命令，实现开机自启
```

### 2.8 验证后端
```bash
curl http://localhost:3001/api/health
# 期望：{"ok":true,"db":{"ok":true,...},"online":0}
```

---

## 3. 配置 Nginx 反代

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/babypoop
sudo ln -s /etc/nginx/sites-available/babypoop /etc/nginx/sites-enabled/
# 把文件里的 your-domain.com 改成你的真实域名
sudo nano /etc/nginx/sites-available/babypoop
sudo nginx -t && sudo systemctl reload nginx
```

---

## 4. 申请 HTTPS 证书

```bash
sudo certbot --nginx -d 你的域名
# 按提示完成；certbot 会自动改 nginx 加证书并配 80→443 重定向
```

浏览器打开 `https://你的域名/api/health` 应返回 JSON。

---

## 5. 记下来给「出 APK」用的值

- **后端域名**：`https://你的域名`（或 `http://你的IP:3001`）
- 出 APK 时，GitHub Secrets 里 `VITE_API_BASE` 就填这个域名。

---

## 排错速查

| 现象 | 处理 |
|------|------|
| 502 Bad Gateway | `pm2 status` 看进程；`pm2 logs babypoop` 看报错 |
| WebSocket 连不上 | 确认 nginx 的 `/socket.io/` 有 `Upgrade`/`Connection upgrade` 头与 `proxy_read_timeout 86400s`（已写好） |
| 数据库连不上 | 查 `.env` 的 `DATABASE_URL`；`sudo -u postgres psql` 验证用户/库存在 |
| HTTPS 证书过期 | `sudo certbot renew`（certbot 已装自动续期） |
| 忘记 JWT 密钥/库密码 | 改 `.env` 后 `pm2 restart babypoop` |
