// 宝宝上厕所 · REST API 封装
// BASE 默认指向 CloudBase 后端默认域名（硬编码兜底，确保 APK 可直接联网）；
// 仅当构建期注入合法 http(s) 域名（VITE_API_BASE）时才覆盖，避免占位符/空值导致连不上。
const INJECTED_BASE = import.meta.env.VITE_API_BASE;
const CLOUDBASE_BASE = 'https://babypoop-server-285028-10-1308227787.sh.run.tcloudbase.com';
const BASE = typeof INJECTED_BASE === 'string' && /^https?:\/\//.test(INJECTED_BASE) ? INJECTED_BASE : CLOUDBASE_BASE;

// Token 管理（Phase 3 会换 Capacitor Preferences，这里封装便于替换）
const LS_TOKEN = 'baby-poop:token';
export const getToken = () => localStorage.getItem(LS_TOKEN);
export const setToken = (t) => (t ? localStorage.setItem(LS_TOKEN, t) : localStorage.removeItem(LS_TOKEN));
// 导出当前生效的后端地址，供 UI 调试显示（诊断连的是哪个域名）
export const API_BASE = BASE;

async function req(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  // 后端所有接口都挂载在 /api 前缀下；前端调用时可能写 /auth/register 也可能写 /api/auth/register，统一补前缀避免漏写
  const API_PREFIX = '/api';
  const fullPath = path.startsWith(API_PREFIX + '/') ? path : API_PREFIX + path;
  let res;
  try {
    res = await fetch(BASE + fullPath, { headers, ...options });
  } catch (e) {
    // 网络层失败（DNS/连接被拒/CORS/证书）。把 BASE 带上便于在手机上诊断到底是连的哪个地址
    throw new Error(`连不上后端[${BASE}]：${e.message}`);
  }
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`后端无有效响应[${BASE}]（可能连到了非预期服务器）`);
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
