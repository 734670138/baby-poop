// 宝宝上厕所 · 后端服务（Express + Socket.IO + PostgreSQL + JWT 鉴权）
import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import * as store from './store.js';
import { signToken, hashPassword, comparePassword, requireAuth, optionalAuth, socketAuth } from './auth.js';
import { ping } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const CLIENT_DIST = path.join(__dirname, '../client/dist');

const app = express();
app.use(cors());
app.use(express.json());

// ---------- 在线状态 ----------
const online = new Set();
const isOnline = (uid) => online.has(uid);

// ---------- 响应辅助 ----------
const ok = (res, data = {}) => res.json({ ok: true, ...data });
const fail = (res, error, code = 400) => res.status(code).json({ ok: false, error });

// 取 userId：优先 JWT 解析的（req.userId），否则用 body/query（兼容老设备）
function resolveUserId(req) {
  return req.userId || req.body?.userId || req.query?.userId;
}

// 广播给配对双方
async function broadcastPair(fromId, event, payload) {
  const partner = await store.getPartner(fromId);
  if (!partner) return;
  const room = 'pair:' + store.pairRoom(fromId, partner.id);
  io.to(room).emit(event, payload);
}

// ================= 账号体系接口（新） =================

// 注册账号（username + password，可携带老设备 userId 迁移数据）
app.post('/api/auth/register', async (req, res) => {
  const { username, password, deviceId, userId: oldUserId } = req.body || {};
  if (!username || !password) return fail(res, '用户名和密码必填');
  if (username.length < 3 || username.length > 32) return fail(res, '用户名需 3-32 位');
  if (password.length < 6) return fail(res, '密码至少 6 位');
  const existing = await store.getAccountByUsername(username);
  if (existing) return fail(res, '用户名已被占用', 409);
  const account = await store.createAccount({ username, password_hash: hashPassword(password) });
  let user;
  if (oldUserId) {
    user = await store.bindUserToAccount(oldUserId, account.id);
  } else {
    const newUser = await store.upsertUser({ id: store.uid(), device_id: deviceId || null });
    user = await store.bindUserToAccount(newUser.id, account.id);
  }
  const token = signToken(account.id);
  ok(res, { token, account: { id: account.id, username: account.username }, user: store.publicUser(user) });
});

// 登录
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return fail(res, '用户名和密码必填');
  const account = await store.getAccountByUsername(username);
  if (!account || !comparePassword(password, account.password_hash)) {
    return fail(res, '用户名或密码错误', 401);
  }
  const user = await store.getPrimaryUserByAccount(account.id);
  const token = signToken(account.id);
  ok(res, { token, account: { id: account.id, username: account.username }, user: user ? store.publicUser(user) : null });
});

// 绑定老设备 user 到当前账号（换设备登录后迁移搭子关系）
app.post('/api/auth/bind', requireAuth, async (req, res) => {
  const { userId: oldUserId } = req.body || {};
  if (!oldUserId) return fail(res, '需要 userId');
  const user = await store.bindUserToAccount(oldUserId, req.account.id);
  ok(res, { user: store.publicUser(user) });
});

// 凭 token 取账号信息（换设备登录后恢复搭子关系）
app.get('/api/auth/me', requireAuth, async (req, res) => {
  const userId = req.userId;
  const user = userId ? await store.getUser(userId) : null;
  const partner = userId ? await store.getPartner(userId) : null;
  ok(res, {
    account: { id: req.account.id, username: req.account.username },
    user: user ? store.publicUser(user) : null,
    partner: partner ? store.publicUser(partner) : null,
    partnerOnline: partner ? isOnline(partner.id) : false,
    stats: userId ? await store.getUserStats(userId) : { total: 0, weekCount: 0, streak: 0 },
  });
});

// 上报 FCM token（用于离线推送）
app.post('/api/auth/fcm', requireAuth, async (req, res) => {
  const { fcm_token } = req.body || {};
  await store.updateAccountFcmToken(req.account.id, fcm_token);
  if (req.userId) await store.updateUserFcmToken(req.userId, fcm_token);
  ok(res, {});
});

// ================= 设备级身份接口（兼容老前端） =================

// 注册/更新设备身份（原 /api/auth/register 逻辑，改名让 /api/auth/register 用于账号注册）
app.post('/api/user/ensure', async (req, res) => {
  const { userId, nickname, avatar_emoji, deviceId } = req.body || {};
  if (!userId) return fail(res, 'userId required');
  const user = await store.upsertUser({ id: userId, nickname, avatar_emoji, device_id: deviceId });
  ok(res, { user: store.publicUser(user) });
});

// ================= 业务接口（optionalAuth 兼容老设备 + JWT） =================

// 个人资料 + 搭子 + 统计
app.get('/api/me', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId) return fail(res, 'userId required');
  const user = await store.getUser(userId);
  if (!user) return fail(res, 'user not found', 404);
  const partner = await store.getPartner(userId);
  ok(res, {
    user: store.publicUser(user),
    partner: partner ? store.publicUser(partner) : null,
    partnerOnline: partner ? isOnline(partner.id) : false,
    stats: await store.getUserStats(userId),
  });
});

// 更新昵称/头像
app.patch('/api/me', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId) return fail(res, 'userId required');
  const { nickname, avatar_emoji } = req.body || {};
  const user = await store.updateUser(userId, { nickname, avatar_emoji });
  ok(res, { user: store.publicUser(user) });
});

// 生成邀请码
app.post('/api/pairing/create', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId || !(await store.getUser(userId))) return fail(res, 'user not found', 404);
  const p = await store.createPairing(userId);
  ok(res, { code: p.code });
});

// 输入邀请码加入
app.post('/api/pairing/join', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId || !(await store.getUser(userId))) return fail(res, 'user not found', 404);
  const { code } = req.body || {};
  const r = await store.joinPairing((code || '').toUpperCase().trim(), userId);
  if (r.error) return fail(res, r.error);
  const room = 'pair:' + store.pairRoom(r.me.id, r.partner.id);
  io.to(room).emit('partner:paired', { partner: store.publicUser(r.me), me: store.publicUser(r.partner) });
  ok(res, { partner: store.publicUser(r.partner) });
});

// 解除配对
app.post('/api/pairing/unpair', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId) return fail(res, 'userId required');
  const partnerId = await store.unpair(userId);
  if (partnerId) {
    const room = 'pair:' + store.pairRoom(userId, partnerId);
    io.to(room).emit('partner:unpaired', { by: userId });
  }
  ok(res, {});
});

// 新增排便记录
app.post('/api/records', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId || !(await store.getUser(userId))) return fail(res, 'user not found', 404);
  const { time, color, status, shape, note } = req.body || {};
  const rec = await store.addRecord({ user_id: userId, time, color, status, shape, note });
  await broadcastPair(userId, 'record:new', { record: rec, from: userId });
  // 成就检查
  try {
    const { checkAchievements } = await import('./achievements.js');
    const unlocked = await checkAchievements(userId);
    if (unlocked.length) io.to('user:' + userId).emit('achievements:unlocked', { achievements: unlocked });
  } catch {}
  // 更新双排周榜
  try {
    const { updateLeaderboardForUser } = await import('./leaderboard.js');
    await updateLeaderboardForUser(userId, store);
  } catch (e) {
    console.error('[leaderboard] 更新失败:', e.message);
  }
  ok(res, { record: rec });
});

// 查询记录
app.get('/api/records', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  const partner = await store.getPartner(userId);
  ok(res, { records: await store.listRecords({ userId, scope: req.query.scope || 'mixed', partnerId: partner?.id }) });
});

// 发送互动
app.post('/api/interactions', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId || !(await store.getUser(userId))) return fail(res, 'user not found', 404);
  const { toId, type, text } = req.body || {};
  const target = toId || (await store.getPartner(userId))?.id;
  if (!target) return fail(res, 'no target');
  const it = await store.addInteraction({ from_id: userId, to_id: target, type, text });
  await broadcastPair(userId, 'interaction:new', { interaction: it, from: userId });
  ok(res, { interaction: it });
});

// 动态流
app.get('/api/dynamics', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  const partner = await store.getPartner(userId);
  ok(res, { dynamics: await store.listDynamics({ userId, partnerId: partner?.id, range: req.query.range || 'all' }) });
});

// 提醒 CRUD（支持定时 scheduled + 即时 instant）
app.post('/api/reminders', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId) return fail(res, 'userId required');
  const { targetId, fire_at, message, type, time, weekdays, target_type } = req.body || {};
  const target = targetId || (await store.getPartner(userId))?.id;
  if (!target) return fail(res, 'no target');
  // 定时提醒：计算下次触发时间戳
  let next_fire_at = req.body.next_fire_at;
  if (type === 'scheduled' && !next_fire_at && time) {
    const { computeNextFireAt } = await import('./scheduler.js');
    next_fire_at = computeNextFireAt(time, weekdays ?? 127);
  }
  const r = await store.addReminder({
    owner_id: userId, target_id: target, fire_at, message,
    type, time, weekdays, target_type, next_fire_at,
  });
  if (type !== 'scheduled') {
    // 即时提醒：立即广播给搭子
    await broadcastPair(userId, 'interaction:new', {
      interaction: { id: r.id, from_id: userId, to_id: target, type: 'remind', text: r.message, created_at: r.created_at },
      from: userId,
    });
  }
  ok(res, { reminder: r });
});

app.get('/api/reminders', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  ok(res, { reminders: await store.listReminders(userId) });
});

app.patch('/api/reminders/:id', optionalAuth, async (req, res) => {
  const r = await store.updateReminder(req.params.id, req.body || {});
  if (!r) return fail(res, 'not found', 404);
  ok(res, { reminder: r });
});

app.delete('/api/reminders/:id', optionalAuth, async (req, res) => {
  await store.removeReminder(req.params.id);
  ok(res, {});
});

// 成就接口（Phase 2 实现，预留兼容）
app.get('/api/achievements', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId) return ok(res, { achievements: [] });
  try {
    ok(res, { achievements: await store.listAchievements(userId) });
  } catch {
    ok(res, { achievements: [] });
  }
});

// 排行榜接口（Phase 2 实现，预留兼容）
app.get('/api/leaderboard', optionalAuth, async (req, res) => {
  const userId = resolveUserId(req);
  if (!userId) return ok(res, { leaderboard: null });
  const partner = await store.getPartner(userId);
  if (!partner) return ok(res, { leaderboard: null });
  const pairKey = store.pairRoom(userId, partner.id);
  const dow = (new Date().getDay() + 6) % 7;
  const ws = new Date();
  ws.setHours(0, 0, 0, 0);
  ws.setDate(ws.getDate() - dow);
  const lb = await store.getLeaderboard(pairKey, ws.getTime());
  ok(res, { leaderboard: lb });
});

// 健康检查
app.get('/api/health', async (req, res) => {
  ok(res, { db: await ping(), online: online.size });
});

// ================= 生产环境静态托管 =================
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return res.status(404).end();
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

// ================= Socket.IO =================
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

io.use(socketAuth);

io.on('connection', (socket) => {
  const userId = socket.userId;
  if (!userId) return;

  online.add(userId);
  (async () => {
    const partner = await store.getPartner(userId);
    if (partner) {
      const room = 'pair:' + store.pairRoom(userId, partner.id);
      socket.join(room);
      socket.join('user:' + userId);
      socket.to(room).emit('partner:online', { userId, online: true });
      if (isOnline(partner.id)) socket.emit('partner:online', { userId: partner.id, online: true });
    }
  })();

  socket.on('disconnect', () => {
    online.delete(userId);
    (async () => {
      const p = await store.getPartner(userId);
      if (p) {
        const room = 'pair:' + store.pairRoom(userId, p.id);
        socket.to(room).emit('partner:online', { userId, online: false });
      }
    })();
  });
});

// 启动定时调度器（Phase 2 实现，未实现时跳过）
import('./scheduler.js')
  .then(({ startScheduler }) => {
    startScheduler({ io, store, broadcastPair, isOnline });
    console.log('[scheduler] 定时调度已启动');
  })
  .catch((e) => console.log('[scheduler] 未启动:', e.message));

import('./leaderboard.js')
  .then(({ startLeaderboardCron }) => {
    startLeaderboardCron({ store });
    console.log('[leaderboard] 周榜结算已启动');
  })
  .catch((e) => console.log('[leaderboard] 未启动:', e.message));

server.listen(PORT, () => {
  console.log(`💩 宝宝上厕所后端已启动: http://localhost:${PORT}`);
  console.log(`   局域网访问: http://${getLanIp()}:${PORT}`);
});

function getLanIp() {
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const ni of ifaces[name]) {
        if (ni.family === 'IPv4' && !ni.internal) return ni.address;
      }
    }
  } catch {}
  return '0.0.0.0';
}
