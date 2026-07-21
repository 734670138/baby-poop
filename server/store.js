// 宝宝上厕所 · PostgreSQL 数据层（适配器模式）
// 保留原 store.js 的全部函数签名，内部实现从 JSON 文件改为 pg 查询。
// 所有函数变 async；index.js 需相应加 await。
// 新增账号体系相关函数（accounts 表）。
import crypto from 'node:crypto';
import { query, withTransaction } from './db.js';

export const uid = () => crypto.randomUUID();
const now = () => Date.now();

// load()：DB 无需预加载，保留签名兼容 index.js 的 store.load() 调用
export async function load() {
  // 可选：启动时打印连接状态（由 index.js 决定是否调用）
}

// ================= 用户 =================
export async function getUser(id) {
  if (!id) return null;
  const r = await query('SELECT * FROM users WHERE id = $1', [id]);
  return r.rows[0] || null;
}

export async function upsertUser({ id, nickname, avatar_emoji, device_id }) {
  // upsert：存在则更新 nickname/avatar/device_id，保留 partner_id/account_id
  const r = await query(
    `INSERT INTO users (id, nickname, avatar_emoji, device_id, created_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (id) DO UPDATE SET
       nickname    = COALESCE(EXCLUDED.nickname, users.nickname),
       avatar_emoji = COALESCE(EXCLUDED.avatar_emoji, users.avatar_emoji),
       device_id   = COALESCE(EXCLUDED.device_id, users.device_id)
     RETURNING *`,
    [id, nickname || '神秘宝子', avatar_emoji || '💩', device_id || null, now()]
  );
  return r.rows[0];
}

export async function updateUser(id, patch) {
  // 动态构造 SET 子句
  const cols = Object.keys(patch).filter((c) => c !== 'id');
  if (cols.length === 0) return getUser(id);
  const setClause = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
  const r = await query(
    `UPDATE users SET ${setClause} WHERE id = $1 RETURNING *`,
    [id, ...cols.map((c) => patch[c])]
  );
  return r.rows[0] || null;
}

export async function getPartner(userId) {
  const u = await getUser(userId);
  if (!u || !u.partner_id) return null;
  return getUser(u.partner_id);
}

// 两人配对共享房间名（按 id 排序，稳定）—— 纯函数保留
export function pairRoom(a, b) {
  return [a, b].sort().join('|');
}

// ================= 配对 =================
function genCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export async function createPairing(inviterId) {
  // 重试避免 code 冲突
  let code;
  for (let i = 0; i < 5; i++) {
    code = genCode();
    const r = await query('SELECT 1 FROM pairings WHERE code = $1', [code]);
    if (r.rowCount === 0) break;
  }
  const r = await query(
    `INSERT INTO pairings (code, inviter_id, status, created_at) VALUES ($1, $2, 'pending', $3) RETURNING *`,
    [code, inviterId, now()]
  );
  return r.rows[0];
}

export async function joinPairing(code, inviteeId) {
  return withTransaction(async (client) => {
    const pr = await client.query('SELECT * FROM pairings WHERE code = $1 FOR UPDATE', [code]);
    const p = pr.rows[0];
    if (!p) return { error: '邀请码不存在' };
    if (p.status === 'linked') return { error: '该邀请码已被使用' };
    if (p.inviter_id === inviteeId) return { error: '不能和自己配对哦' };

    // 解除双方旧配对
    await unlink(client, p.inviter_id);
    await unlink(client, inviteeId);

    // 建立配对
    await client.query(
      `UPDATE pairings SET invitee_id = $1, status = 'linked' WHERE code = $2`,
      [inviteeId, code]
    );
    await client.query('UPDATE users SET partner_id = $1 WHERE id = $2', [inviteeId, p.inviter_id]);
    await client.query('UPDATE users SET partner_id = $1 WHERE id = $2', [p.inviter_id, inviteeId]);

    const me = (await client.query('SELECT * FROM users WHERE id = $1', [inviteeId])).rows[0];
    const partner = (await client.query('SELECT * FROM users WHERE id = $1', [p.inviter_id])).rows[0];
    return { pairing: p, partner, me };
  });
}

async function unlink(client, userId) {
  if (!userId) return;
  const u = (await client.query('SELECT partner_id FROM users WHERE id = $1', [userId])).rows[0];
  if (!u) return;
  if (u.partner_id) {
    await client.query('UPDATE users SET partner_id = NULL WHERE id = $1', [u.partner_id]);
  }
  await client.query('UPDATE users SET partner_id = NULL WHERE id = $1', [userId]);
}

export async function unpair(userId) {
  const u = await getUser(userId);
  if (!u) return null;
  return withTransaction(async (client) => {
    const partnerId = u.partner_id;
    await unlink(client, userId);
    // 失效相关 pairing
    await client.query(
      `UPDATE pairings SET status = 'expired'
       WHERE (inviter_id = $1 OR invitee_id = $1) AND status = 'linked'`,
      [userId]
    );
    return partnerId;
  });
}

// ================= 记录 =================
export async function addRecord({ user_id, time, color, status, shape, note }) {
  const r = await query(
    `INSERT INTO records (id, user_id, time, color, status, shape, note, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [uid(), user_id, time ? Number(time) : now(), color || 'brown', status || 'smooth', Number(shape) || 4, note || '', now()]
  );
  return r.rows[0];
}

export async function listRecords({ userId, scope, partnerId }) {
  let sql, params;
  if (scope === 'mine') {
    sql = 'SELECT * FROM records WHERE user_id = $1 ORDER BY created_at DESC';
    params = [userId];
  } else if (scope === 'partner' && partnerId) {
    sql = 'SELECT * FROM records WHERE user_id = $1 ORDER BY created_at DESC';
    params = [partnerId];
  } else if (partnerId) {
    sql = 'SELECT * FROM records WHERE user_id IN ($1, $2) ORDER BY created_at DESC';
    params = [userId, partnerId];
  } else {
    sql = 'SELECT * FROM records WHERE user_id = $1 ORDER BY created_at DESC';
    params = [userId];
  }
  const r = await query(sql, params);
  return r.rows;
}

// ================= 互动 =================
export async function addInteraction({ from_id, to_id, type, text }) {
  const r = await query(
    `INSERT INTO interactions (id, from_id, to_id, type, text, created_at)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [uid(), from_id, to_id, type, text || '', now()]
  );
  return r.rows[0];
}

// ================= 动态流（记录 + 互动 合并排序） =================
export async function listDynamics({ userId, partnerId, range }) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayTs = startOfToday.getTime();
  const since = range === 'today' ? todayTs : 0;

  const uids = partnerId ? [userId, partnerId] : [userId];
  const items = [];

  // 记录（显式 IN 展开，兼容 pg-mem，生产 PG 同样适用）
  const recSql = uids.length === 2
    ? 'SELECT * FROM records WHERE user_id IN ($1, $2) AND created_at >= $3 ORDER BY created_at DESC'
    : 'SELECT * FROM records WHERE user_id = $1 AND created_at >= $2 ORDER BY created_at DESC';
  const recParams = uids.length === 2 ? [uids[0], uids[1], since] : [uids[0], since];
  const recR = await query(recSql, recParams);
  for (const r of recR.rows) {
    items.push({ kind: 'record', id: r.id, user_id: r.user_id, created_at: Number(r.created_at), payload: r });
  }
  // 互动（from 或 to 命中相关用户）
  const itSql = uids.length === 2
    ? 'SELECT * FROM interactions WHERE (from_id IN ($1, $2) OR to_id IN ($1, $2)) AND created_at >= $3 ORDER BY created_at DESC'
    : 'SELECT * FROM interactions WHERE (from_id = $1 OR to_id = $1) AND created_at >= $2 ORDER BY created_at DESC';
  const itParams = uids.length === 2 ? [uids[0], uids[1], since] : [uids[0], since];
  const itR = await query(itSql, itParams);
  for (const it of itR.rows) {
    items.push({ kind: 'interaction', id: it.id, user_id: it.from_id, created_at: Number(it.created_at), payload: it });
  }
  return items.sort((a, b) => b.created_at - a.created_at);
}

// ================= 提醒（扩展：支持定时 scheduled） =================
export async function addReminder({
  owner_id, target_id, fire_at, message,
  type = 'instant', time = null, weekdays = 127, target_type = 'self', next_fire_at = null,
}) {
  const r = await query(
    `INSERT INTO reminders (id, owner_id, target_id, type, fire_at, time, weekdays, target_type, next_fire_at, message, enabled, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, $11) RETURNING *`,
    [uid(), owner_id, target_id, type, fire_at ? Number(fire_at) : null, time, weekdays, target_type, next_fire_at, message || '该去拉屎啦，别憋着！', now()]
  );
  return r.rows[0];
}

export async function listReminders(userId) {
  const r = await query(
    `SELECT * FROM reminders WHERE owner_id = $1 OR target_id = $1 ORDER BY created_at DESC`,
    [userId]
  );
  return r.rows;
}

export async function updateReminder(id, patch) {
  const cols = Object.keys(patch).filter((c) => c !== 'id');
  if (cols.length === 0) return null;
  const setClause = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
  const r = await query(
    `UPDATE reminders SET ${setClause} WHERE id = $1 RETURNING *`,
    [id, ...cols.map((c) => patch[c])]
  );
  return r.rows[0] || null;
}

export async function removeReminder(id) {
  await query('DELETE FROM reminders WHERE id = $1', [id]);
}

// 定时提醒调度查询：到期需触发的提醒
export async function listDueReminders() {
  const nowTs = now();
  const r = await query(
    `SELECT * FROM reminders
     WHERE type = 'scheduled' AND enabled = true AND next_fire_at IS NOT NULL AND next_fire_at <= $1`,
    [nowTs]
  );
  return r.rows;
}

// ================= 统计 =================
export async function getUserStats(userId) {
  const totalR = await query('SELECT COUNT(*) AS n FROM records WHERE user_id = $1', [userId]);
  const total = Number(totalR.rows[0]?.n || 0);

  // 本周（周一起）
  const dow = (new Date().getDay() + 6) % 7;
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - dow);
  const weekTs = weekStart.getTime();
  const weekR = await query(
    'SELECT COUNT(*) AS n FROM records WHERE user_id = $1 AND created_at >= $2',
    [userId, weekTs]
  );
  const weekCount = Number(weekR.rows[0]?.n || 0);

  // 连续天数：取有打卡的日期集合，从今天往前数（纯 JS 计算，避免 SQL 日期函数方言差异）
  const daysR = await query('SELECT created_at FROM records WHERE user_id = $1', [userId]);
  const days = new Set();
  for (const r of daysR.rows) {
    const d = new Date(Number(r.created_at));
    d.setHours(0, 0, 0, 0);
    days.add(d.getTime());
  }
  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  while (days.has(cursor.getTime())) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return { total, weekCount, streak };
}

// ================= 账号体系 =================
export async function createAccount({ username, password_hash }) {
  const r = await query(
    `INSERT INTO accounts (id, username, password_hash, created_at) VALUES ($1, $2, $3, $4) RETURNING *`,
    [uid(), username, password_hash, now()]
  );
  return r.rows[0];
}

export async function getAccountByUsername(username) {
  const r = await query('SELECT * FROM accounts WHERE username = $1', [username]);
  return r.rows[0] || null;
}

export async function getAccountById(id) {
  const r = await query('SELECT * FROM accounts WHERE id = $1', [id]);
  return r.rows[0] || null;
}

export async function updateAccountFcmToken(id, fcm_token) {
  await query('UPDATE accounts SET fcm_token = $1 WHERE id = $2', [fcm_token || null, id]);
}

export async function updateUserFcmToken(userId, fcm_token) {
  await query('UPDATE users SET fcm_token = $1 WHERE id = $2', [fcm_token || null, userId]);
}

// 获取 account 的主 user（换设备登录后取回搭子关系）
export async function getPrimaryUserByAccount(accountId) {
  const r = await query('SELECT * FROM users WHERE account_id = $1 ORDER BY created_at ASC LIMIT 1', [accountId]);
  return r.rows[0] || null;
}

// 绑定设备 user 到 account，并把该 user 的 records/interactions/partner 关系迁移过来
export async function bindUserToAccount(userId, accountId) {
  return withTransaction(async (client) => {
    // 若 account 已有主 user，把当前设备 user 的数据合并到主 user
    const existing = await client.query('SELECT * FROM users WHERE account_id = $1 ORDER BY created_at ASC LIMIT 1', [accountId]);
    let primaryUser = existing.rows[0];

    if (primaryUser && primaryUser.id !== userId) {
      // 迁移 records
      await client.query('UPDATE records SET user_id = $1 WHERE user_id = $2', [primaryUser.id, userId]);
      // 迁移 interactions（from/to）
      await client.query('UPDATE interactions SET from_id = $1 WHERE from_id = $2', [primaryUser.id, userId]);
      await client.query('UPDATE interactions SET to_id = $1 WHERE to_id = $2', [primaryUser.id, userId]);
      // 迁移 reminders
      await client.query('UPDATE reminders SET owner_id = $1 WHERE owner_id = $2', [primaryUser.id, userId]);
      await client.query('UPDATE reminders SET target_id = $1 WHERE target_id = $2', [primaryUser.id, userId]);
      // 迁移 partner 关系（若当前设备 user 有搭子，把搭子指向主 user）
      const cur = (await client.query('SELECT partner_id FROM users WHERE id = $1', [userId])).rows[0];
      if (cur.partner_id) {
        await client.query('UPDATE users SET partner_id = $1 WHERE id = $2', [primaryUser.id, cur.partner_id]);
        await client.query('UPDATE users SET partner_id = $1 WHERE id = $2', [primaryUser.id, userId]);
      }
      // 删除被合并的设备 user
      await client.query('DELETE FROM users WHERE id = $1', [userId]);
      return primaryUser;
    }
    // 否则直接绑定 account_id
    await client.query('UPDATE users SET account_id = $1 WHERE id = $2', [accountId, userId]);
    const r = await client.query('SELECT * FROM users WHERE id = $1', [userId]);
    return r.rows[0];
  });
}

// ================= 成就 =================
export async function unlockAchievement(userId, code) {
  const r = await query(
    `INSERT INTO achievements (id, user_id, code, unlocked_at) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, code) DO NOTHING RETURNING *`,
    [uid(), userId, code, now()]
  );
  return r.rows[0] || null; // null 表示已解锁过
}

export async function listAchievements(userId) {
  const r = await query('SELECT * FROM achievements WHERE user_id = $1 ORDER BY unlocked_at DESC', [userId]);
  return r.rows;
}

// ================= 排行榜 =================
export async function upsertLeaderboard({ pair_key, week_start, user_a_id, user_b_id, count_a, count_b, winner_id }) {
  const r = await query(
    `INSERT INTO leaderboard (id, pair_key, week_start, user_a_id, user_b_id, count_a, count_b, winner_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [uid(), pair_key, week_start, user_a_id, user_b_id, count_a, count_b, winner_id]
  );
  return r.rows[0];
}

export async function updateLeaderboard(id, patch) {
  const cols = Object.keys(patch).filter((c) => c !== 'id');
  if (cols.length === 0) return null;
  const setClause = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
  const r = await query(
    `UPDATE leaderboard SET ${setClause} WHERE id = $1 RETURNING *`,
    [id, ...cols.map((c) => patch[c])]
  );
  return r.rows[0] || null;
}

export async function getLeaderboard(pair_key, week_start) {
  const r = await query(
    'SELECT * FROM leaderboard WHERE pair_key = $1 AND week_start = $2',
    [pair_key, week_start]
  );
  return r.rows[0] || null;
}

// ================= 公开用户（去掉 device_id / account_id 等敏感字段） =================
export function publicUser(u) {
  if (!u) return null;
  const { device_id, account_id, fcm_token, ...rest } = u;
  return { ...rest, created_at: Number(rest.created_at) };
}
