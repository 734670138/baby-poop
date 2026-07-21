-- 宝宝上厕所 · 开发模式建表脚本（pg-mem 内存库兼容）
-- 与 schema.sql 等价，但去掉 pg-mem 不支持的语法：
--   * 无 CREATE EXTENSION / gen_random_uuid（UUID 由应用层 crypto.randomUUID() 生成并写入）
--   * created_at 用 DEFAULT 0，由 store.js 显式写入 Date.now()
--   * 去掉 partial index 的 WHERE 子句
-- 生产环境仍用 schema.sql（PostgreSQL）。

-- ============ 账号表 ============
CREATE TABLE IF NOT EXISTS accounts (
  id            UUID PRIMARY KEY,
  username      VARCHAR(32) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone         VARCHAR(20),
  fcm_token     VARCHAR(255),
  created_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_accounts_username ON accounts(username);

-- ============ 用户表 ============
CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY,
  account_id    UUID REFERENCES accounts(id) ON DELETE SET NULL,
  nickname      VARCHAR(32) NOT NULL DEFAULT '神秘宝子',
  avatar_emoji  VARCHAR(16) NOT NULL DEFAULT '💩',
  device_id     VARCHAR(128),
  partner_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  fcm_token     VARCHAR(255),
  created_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_users_account_id ON users(account_id);
CREATE INDEX IF NOT EXISTS idx_users_partner_id ON users(partner_id);

-- ============ 配对邀请码表 ============
CREATE TABLE IF NOT EXISTS pairings (
  code          VARCHAR(8) PRIMARY KEY,
  inviter_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invitee_id    UUID REFERENCES users(id) ON DELETE SET NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending',
  created_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_pairings_status ON pairings(status);

-- ============ 排便记录表 ============
CREATE TABLE IF NOT EXISTS records (
  id            UUID PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  time          BIGINT NOT NULL,
  color         VARCHAR(16) NOT NULL DEFAULT 'brown',
  status        VARCHAR(16) NOT NULL DEFAULT 'smooth',
  shape         SMALLINT NOT NULL DEFAULT 4,
  note          VARCHAR(240) NOT NULL DEFAULT '',
  created_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_records_user_id ON records(user_id);
CREATE INDEX IF NOT EXISTS idx_records_created_at ON records(created_at DESC);

-- ============ 互动表 ============
CREATE TABLE IF NOT EXISTS interactions (
  id            UUID PRIMARY KEY,
  from_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          VARCHAR(32) NOT NULL,
  text          VARCHAR(240) NOT NULL DEFAULT '',
  created_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_interactions_from ON interactions(from_id);
CREATE INDEX IF NOT EXISTS idx_interactions_to ON interactions(to_id);
CREATE INDEX IF NOT EXISTS idx_interactions_created_at ON interactions(created_at DESC);

-- ============ 提醒表 ============
CREATE TABLE IF NOT EXISTS reminders (
  id            UUID PRIMARY KEY,
  owner_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          VARCHAR(16) NOT NULL DEFAULT 'instant',
  fire_at       BIGINT,
  time          VARCHAR(5),
  weekdays      SMALLINT NOT NULL DEFAULT 127,
  target_type   VARCHAR(8) NOT NULL DEFAULT 'self',
  next_fire_at  BIGINT,
  last_fired_at BIGINT,
  message       VARCHAR(240) NOT NULL DEFAULT '该去拉屎啦，别憋着！',
  enabled       BOOLEAN NOT NULL DEFAULT true,
  created_at    BIGINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_reminders_owner ON reminders(owner_id);
CREATE INDEX IF NOT EXISTS idx_reminders_target ON reminders(target_id);
CREATE INDEX IF NOT EXISTS idx_reminders_fire ON reminders(type, enabled, next_fire_at);

-- ============ 成就徽章表 ============
CREATE TABLE IF NOT EXISTS achievements (
  id           UUID PRIMARY KEY,
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code         VARCHAR(32) NOT NULL,
  unlocked_at  BIGINT NOT NULL DEFAULT 0,
  UNIQUE(user_id, code)
);
CREATE INDEX IF NOT EXISTS idx_achievements_user ON achievements(user_id);

-- ============ 双排搭子周排行榜表 ============
CREATE TABLE IF NOT EXISTS leaderboard (
  id          UUID PRIMARY KEY,
  pair_key    VARCHAR(73) NOT NULL,
  week_start  BIGINT NOT NULL,
  user_a_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_b_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  count_a     SMALLINT NOT NULL DEFAULT 0,
  count_b     SMALLINT NOT NULL DEFAULT 0,
  winner_id   UUID REFERENCES users(id),
  UNIQUE(pair_key, week_start)
);
CREATE INDEX IF NOT EXISTS idx_leaderboard_pair ON leaderboard(pair_key, week_start DESC);
