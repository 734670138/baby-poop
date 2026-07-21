#!/usr/bin/env bash
#
# 宝宝上厕所 · VPS 一键部署脚本（Ubuntu / Debian）
# 用途：自动安装系统依赖、创建数据库、生成 .env、安装后端依赖、启动 PM2
# 用法（项目已 clone 到 /var/www/babypoop 后，在 VPS 上执行）：
#   sudo bash deploy/setup.sh
# 说明：Nginx 反代与 HTTPS 证书涉及域名，需你手动配，脚本末尾会打印步骤。
#
set -euo pipefail

echo "=============================================="
echo "  宝宝上厕所 · VPS 部署脚本"
echo "=============================================="

# ---------- 0. 权限检查 ----------
if [ "$(id -u)" -ne 0 ]; then
  echo "请使用 root 运行：sudo bash deploy/setup.sh" >&2
  exit 1
fi

# ---------- 可配置项 ----------
APP_DIR="/var/www/babypoop"
DB_NAME="babypoop"
DB_USER="babypoop"
DB_PASS="$(openssl rand -hex 16)"     # 随机数据库密码
JWT_SECRET="$(openssl rand -hex 32)"  # 随机 JWT 密钥
PORT=3001

read -r -p "输入你的域名（回车留空则用服务器 IP，建议填域名以便 HTTPS）: " DOMAIN
if [ -z "$DOMAIN" ]; then
  DOMAIN="$(curl -s -4 icanhazip.com || hostname -I | awk '{print $1}')"
  echo "未填域名，将用: $DOMAIN"
fi

echo ""
echo "部署参数："
echo "  目录:   $APP_DIR"
echo "  库名:   $DB_NAME / 用户: $DB_USER"
echo "  域名:   $DOMAIN"
echo "  端口:   $PORT"
echo ""

# ---------- 1. 系统依赖 ----------
echo "==> [1/7] 安装系统依赖（Node / PostgreSQL / Nginx / PM2 / Certbot）"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y

if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 18 ]; then
  echo "安装 Node 18 ..."
  curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
  apt-get install -y nodejs
fi

apt-get install -y postgresql postgresql-contrib nginx git ufw
npm install -g pm2 || true
apt-get install -y certbot python3-certbot-nginx || true

# ---------- 2. 数据库 ----------
echo "==> [2/7] 创建数据库与用户"
if sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" | grep -q 1; then
  echo "用户 $DB_USER 已存在，跳过创建"
else
  sudo -u postgres psql -c "CREATE USER $DB_USER WITH PASSWORD '$DB_PASS';"
  sudo -u postgres psql -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;"
  sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DB_NAME TO $DB_USER;"
fi

# 建表（幂等）
sudo -u postgres psql -d "$DB_NAME" -f "$APP_DIR/server/schema.sql"

# ---------- 3. 环境变量 ----------
echo "==> [3/7] 写入 .env"
cp "$APP_DIR/deploy/.env.example" "$APP_DIR/.env"
sed -i "s#^DATABASE_URL=.*#DATABASE_URL=postgres://$DB_USER:$DB_PASS@localhost:5432/$DB_NAME#" "$APP_DIR/.env"
sed -i "s#^JWT_SECRET=.*#JWT_SECRET=$JWT_SECRET#" "$APP_DIR/.env"
sed -i "s#^PORT=.*#PORT=$PORT#" "$APP_DIR/.env"
echo ".env 已生成（DATABASE_URL / JWT_SECRET / PORT）"

# ---------- 4. 后端依赖（仅后端，轻量） ----------
echo "==> [4/7] 安装后端依赖（仅 server，不装前端/Capacitor）"
cd "$APP_DIR/server"
npm install --omit=dev 2>/dev/null || npm install
cd "$APP_DIR"

# ---------- 5. 构建前端（可选） ----------
read -r -p "是否构建网页版前端（APK 可输入 n 跳过）? [Y/n]: " BUILD_WEB
BUILD_WEB="${BUILD_WEB:-Y}"
if [[ "$BUILD_WEB" =~ ^[Yy] ]]; then
  echo "==> [5/7] 构建前端"
  npm --prefix client install
  npm --prefix client run build
else
  echo "==> [5/7] 跳过前端构建（APK 模式）"
fi

# ---------- 6. 启动 PM2 ----------
echo "==> [6/7] 启动服务（PM2）"
cd "$APP_DIR"
pm2 start deploy/ecosystem.config.js --env production
pm2 save
pm2 startup || true

sleep 2
echo "健康检查："
curl -s "http://localhost:$PORT/api/health" || echo "(健康检查失败，请查 pm2 logs babypoop)"

# ---------- 7. 防火墙 ----------
echo "==> [7/7] 开放防火墙端口"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable || true

echo ""
echo "=============================================="
echo "  部署完成！后端已在 http://localhost:$PORT 运行"
echo "=============================================="
echo ""
echo "接下来（手动）："
echo "1) 配置 Nginx 反代："
echo "   sudo cp $APP_DIR/deploy/nginx.conf /etc/nginx/sites-available/babypoop"
echo "   sudo ln -s /etc/nginx/sites-available/babypoop /etc/nginx/sites-enabled/"
echo "   编辑该文件，把 your-domain.com 替换为: $DOMAIN"
echo "   sudo nginx -t && sudo systemctl reload nginx"
echo ""
echo "2) 申请 HTTPS 证书（需域名已解析到本机）："
echo "   sudo certbot --nginx -d $DOMAIN"
echo ""
echo "3) 验证：浏览器打开 https://$DOMAIN/api/health 应返回 JSON"
echo ""
echo "数据库密码（请记好）: $DB_PASS"
echo "JWT 密钥（已写入 .env）: $JWT_SECRET"
