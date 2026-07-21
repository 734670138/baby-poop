// 宝宝上厕所 · REST API 封装
// BASE 由环境变量 VITE_API_BASE 驱动（GitHub Actions 注入或 .env.production）；
// 未注入时回退到 CloudBase 后端默认域名，确保 APK 即使没配 Secret 也能直接联网。
const FALLBACK_BASE = 'https://babypoop-server-285028-10-1308227787.sh.run.tcloudbase.com';
const BASE = import.meta.env.VITE_API_BASE || FALLBACK_BASE;

// Token 管理（Phase 3 会换 Capacitor Preferences，这里封装便于替换）
const LS_TOKEN = 'baby-poop:token';
export const getToken = () => localStorage.getItem(LS_TOKEN);
export const setToken = (t) => (t ? localStorage.setItem(LS_TOKEN, t) : localStorage.removeItem(LS_TOKEN));

async function req(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch(BASE + path, { headers, ...options });
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error('服务器开小差了');
  }
  if (!data.ok) throw new Error(data.error || '请求失败');
  return data;
}

export const api = {
  // ---------- 设备级身份（兼容老前端） ----------
  register: (userId, nickname, avatar_emoji, deviceId) =>
    req('/user/ensure', { method: 'POST', body: JSON.stringify({ userId, nickname, avatar_emoji, deviceId }) }),

  // ---------- 账号体系 ----------
  authRegister: (username, password, deviceId, oldUserId) =>
    req('/auth/register', { method: 'POST', body: JSON.stringify({ username, password, deviceId, userId: oldUserId }) }),
  authLogin: (username, password) =>
    req('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  authBind: (oldUserId) =>
    req('/auth/bind', { method: 'POST', body: JSON.stringify({ userId: oldUserId }) }),
  authMe: () => req('/auth/me'),
  saveFcmToken: (fcm_token) =>
    req('/auth/fcm', { method: 'POST', body: JSON.stringify({ fcm_token }) }),

  // ---------- 个人资料 ----------
  me: (userId) => req('/me?userId=' + encodeURIComponent(userId)),
  updateProfile: (nickname, avatar_emoji) =>
    req('/me', { method: 'PATCH', body: JSON.stringify({ nickname, avatar_emoji }) }),

  // ---------- 配对 ----------
  createPairing: (userId) => req('/pairing/create', { method: 'POST', body: JSON.stringify({ userId }) }),
  joinPairing: (userId, code) => req('/pairing/join', { method: 'POST', body: JSON.stringify({ userId, code }) }),
  unpair: (userId) => req('/pairing/unpair', { method: 'POST', body: JSON.stringify({ userId }) }),

  // ---------- 记录 ----------
  addRecord: (userId, payload) =>
    req('/records', { method: 'POST', body: JSON.stringify({ userId, ...payload }) }),
  records: (userId, scope) =>
    req('/records?userId=' + encodeURIComponent(userId) + '&scope=' + (scope || 'mixed')),

  // ---------- 互动 ----------
  sendInteraction: (userId, toId, type, text) =>
    req('/interactions', { method: 'POST', body: JSON.stringify({ userId, toId, type, text }) }),

  // ---------- 动态流 ----------
  dynamics: (userId, range) =>
    req('/dynamics?userId=' + encodeURIComponent(userId) + '&range=' + (range || 'all')),

  // ---------- 提醒（支持定时 scheduled 参数） ----------
  addReminder: (userId, targetId, fire_at, message, extra = {}) =>
    req('/reminders', {
      method: 'POST',
      body: JSON.stringify({ userId, targetId, fire_at, message, ...extra }),
    }),
  reminders: (userId) => req('/reminders?userId=' + encodeURIComponent(userId)),
  updateReminder: (id, patch) =>
    req('/reminders/' + id, { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteReminder: (id) => req('/reminders/' + id, { method: 'DELETE' }),

  // ---------- 成就 ----------
  achievements: (userId) => req('/achievements?userId=' + encodeURIComponent(userId)),

  // ---------- 排行榜 ----------
  leaderboard: (userId) => req('/leaderboard?userId=' + encodeURIComponent(userId)),
};
