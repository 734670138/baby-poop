-- 宝宝上厕所 · PostgreSQL 建表脚本
-- 用法：psql -U postgres -d <你的数据库名> -f schema.sql
-- 说明：时间戳统一用 bigint 存毫秒（与原 Date.now() 一致）；UUID 使用 PostgreSQL 13+ 内置的 gen_random_uuid()（无需 pgcrypto 扩展）
-- 注意：CloudBase 的 SQL 型数据库通常是单库实例，直接在控制台「SQL 编辑器」执行本脚本即可，无需新建 babypoop 数据库。

-- ============ 账号表（账号密码登录） ============
CREATE TABLE IF NOT EXISTS accounts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username      VARCHAR(32) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,           -- bcrypt 哈希
  phone         VARCHAR(20),                      -- 可空，v2 叠加手机号绑定
  fcm_token     VARCHAR(255),                     -- FCM 推送 token
  created_at    BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_accounts_username ON accounts(username);

-- ============ 用户表（设备级身份，可绑定到 account） ============
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id    UUID REFERENCES accounts(id) ON DELETE SET NULL,  -- 绑定的账号（可空，兼容老设备用户）
  nickname      VARCHAR(32) NOT NULL DEFAULT '神秘宝子',
  avatar_emoji  VARCHAR(16) NOT NULL DEFAULT '💩',
  device_id     VARCHAR(128),                     -- 设备标识
  partner_id    UUID REFERENCES users(id) ON DELETE SET NULL,     -- 双排搭子（自引用）
  fcm_token     VARCHAR(255),                     -- 设备级 FCM token（账号级 token 存 accounts）
  created_at    BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_users_account_id ON users(account_id);
CREATE INDEX IF NOT EXISTS idx_users_partner_id ON users(partner_id);

-- ============ 配对邀请码表 ============
CREATE TABLE IF NOT EXISTS pairings (
  code          VARCHAR(8) PRIMARY KEY,           -- 4 位易读码
  inviter_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending',  -- pending/linked/expired
  created_at    BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_pairings_status ON pairings(status);

-- ============ 排便记录表 ============
CREATE TABLE IF NOT EXISTS records (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  time          BIGINT NOT NULL,                  -- 排便时间（默认现在）
  color         VARCHAR(16) NOT NULL DEFAULT 'brown',
  status        VARCHAR(16) NOT NULL DEFAULT 'smooth',
  shape         SMALLINT NOT NULL DEFAULT 4,       -- Bristol 1-7
  note          VARCHAR(240) NOT NULL DEFAULT '',
  created_at    BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_records_user_id ON records(user_id);
CREATE INDEX IF NOT EXISTS idx_records_created_at ON records(created_at DESC);

-- ============ 互动表（鼓励/爱心/纸巾/提醒） ============
CREATE TABLE IF NOT EXISTS interactions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          VARCHAR(32) NOT NULL,              -- encourage/heart/toilet_paper/remind
  text          VARCHAR(240) NOT NULL DEFAULT '',
  created_at    BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_interactions_from ON interactions(from_id);
CREATE INDEX IF NOT EXISTS idx_interactions_to ON interactions(to_id);
CREATE INDEX IF NOT EXISTS idx_interactions_created_at ON interactions(created_at DESC);

-- ============ 提醒表（扩展：支持定时 scheduled + 即时 instant） ============
CREATE TABLE IF NOT EXISTS reminders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          VARCHAR(16) NOT NULL DEFAULT 'instant',   -- instant / scheduled
  fire_at       BIGINT,                              -- 即时提醒触发时间（instant 用）
  time          VARCHAR(5),                          -- 定时提醒 'HH:mm'（scheduled 用）
  weekdays      SMALLINT NOT NULL DEFAULT 127,        -- 位掩码 1-127（周日=1bit0...周六=1bit6，127=每天）
  target_type   VARCHAR(8) NOT NULL DEFAULT 'self',   -- self / partner
  next_fire_at  BIGINT,                              -- 下次触发时间戳
  last_fired_at BIGINT,                              -- 上次触发时间戳
  message       VARCHAR(240) NOT NULL DEFAULT '该去拉屎啦，别憋着！',
  enabled       BOOLEAN NOT NULL DEFAULT true,
  created_at    BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint
);
CREATE INDEX IF NOT EXISTS idx_reminders_owner ON reminders(owner_id);
CREATE INDEX IF NOT EXISTS idx_reminders_target ON reminders(target_id);
CREATE INDEX IF NOT EXISTS idx_reminders_fire ON reminders(type, enabled, next_fire_at) WHERE type = 'scheduled' AND enabled = true;

-- ============ 成就徽章表 ============
CREATE TABLE IF NOT EXISTS achievements (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code         VARCHAR(32) NOT NULL,              -- first_poop/streak_7/...
  unlocked_at  BIGINT NOT NULL DEFAULT (extract(epoch from now()) * 1000)::bigint,
  UNIQUE(user_id, code)
);
CREATE INDEX IF NOT EXISTS idx_achievements_user ON achievements(user_id);

-- ============ 双排搭子周排行榜表 ============
CREATE TABLE IF NOT EXISTS leaderboard (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pair_key    VARCHAR(73) NOT NULL,               -- 两个 user_id 排序后用 | 拼接（与 pairRoom 一致）
  week_start  BIGINT NOT NULL,                     -- 周一 0 点时间戳
  user_a_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  count_a     SMALLINT NOT NULL DEFAULT 0,
  count_b     SMALLINT NOT NULL DEFAULT 0,
  winner_id   UUID REFERENCES users(id),          -- 胜者（平局为 NULL）
  UNIQUE(pair_key, week_start)
);
CREATE INDEX IF NOT EXISTS idx_leaderboard_pair ON leaderboard(pair_key, week_start DESC);

-- 完成
