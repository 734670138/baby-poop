// 宝宝上厕所 · 本地冒烟测试
// 启动后端（pg-mem 开发模式），覆盖 注册/登录/配对/记录/互动/成就/动态/提醒/排行榜/健康检查 全流程
// 用法：node smoke-test.mjs
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3111;
const BASE = `http://localhost:${PORT}`;

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? '✅' : '❌'} ${name}${detail ? '  → ' + detail : ''}`);
}

// 启动后端（强制开发模式：去掉 DATABASE_URL）
const env = { ...process.env };
delete env.DATABASE_URL;
env.PORT = String(PORT);
const srv = spawn('node', ['index.js'], {
  cwd: __dirname,
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverErr = '';
srv.stdout.on('data', (d) => process.stdout.write('[server] ' + d));
srv.stderr.on('data', (d) => { serverErr += d; process.stderr.write('[server-err] ' + d); });

// 等待健康检查通过
async function waitReady(timeoutMs = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function api(method, p, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = 'Bearer ' + token;
  const res = await fetch(BASE + p, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
}

async function run() {
  const ready = await waitReady();
  if (!ready) {
    console.error('\n❌ 后端未能启动（pg-mem _schema 加载或代码错误）');
    srv.kill('SIGKILL');
    process.exit(1);
  }

  // 1. 注册 A
  const regA = await api('POST', '/api/auth/register', { body: { username: 'alice', password: 'secret123', deviceId: 'dev-A' } });
  check('注册账号 A', regA.data?.ok && regA.data?.token, regA.data?.error || regA.data?.account?.username);
  const tokenA = regA.data?.token;
  const userA = regA.data?.user;

  // 2. 注册 B
  const regB = await api('POST', '/api/auth/register', { body: { username: 'bob', password: 'secret123', deviceId: 'dev-B' } });
  check('注册账号 B', regB.data?.ok && regB.data?.token, regB.data?.error || regB.data?.account?.username);
  const tokenB = regB.data?.token;
  const userB = regB.data?.user;

  // 3. A 生成邀请码
  const createP = await api('POST', '/api/pairing/create', { token: tokenA });
  check('A 生成配对邀请码', createP.data?.ok && createP.data?.code, createP.data?.code || createP.data?.error);
  const code = createP.data?.code;

  // 4. B 加入配对
  const joinP = await api('POST', '/api/pairing/join', { token: tokenB, body: { code } });
  check('B 加入配对（双排成功）', joinP.data?.ok && joinP.data?.partner?.id === userA.id, joinP.data?.partner?.nickname || joinP.data?.error);

  // 5. A 添加排便记录（Bristol 4）
  const rec = await api('POST', '/api/records', { token: tokenA, body: { color: 'brown', status: 'smooth', shape: 4, note: '顺畅' } });
  check('A 添加排便记录', rec.data?.ok && rec.data?.record?.id, rec.data?.record?.shape ?? rec.data?.error);
  const recId = rec.data?.record?.id;

  // 6. A 查成就（应解锁 first_poop + first_double）
  const ach = await api('GET', '/api/achievements', { token: tokenA });
  const codes = (ach.data?.achievements || []).map((a) => a.code);
  check('成就解锁（first_poop / first_double）', codes.includes('first_poop') && codes.includes('first_double'), codes.join(','));

  // 7. A 给 B 送爱心
  const heart = await api('POST', '/api/interactions', { token: tokenA, body: { toId: userB.id, type: 'heart', text: '么么哒' } });
  check('A 给 B 送爱心', heart.data?.ok && heart.data?.interaction?.id, heart.data?.interaction?.type ?? heart.data?.error);

  // 8. A 给搭子鼓励（不传 toId，走默认搭子）
  const enc = await api('POST', '/api/interactions', { token: tokenA, body: { type: 'encourage' } });
  check('A 给搭子鼓励（默认搭子）', enc.data?.ok && enc.data?.interaction?.id, enc.data?.error || 'ok');

  // 9. 动态流（全部）
  const dyn = await api('GET', '/api/dynamics?range=all', { token: tokenA });
  check('动态流（全部）含记录+互动', dyn.data?.ok && Array.isArray(dyn.data?.dynamics) && dyn.data.dynamics.length >= 3,
    `共 ${dyn.data?.dynamics?.length} 条`);

  // 10. 动态流（今天）
  const dynToday = await api('GET', '/api/dynamics?range=today', { token: tokenA });
  check('动态流（今天）', dynToday.data?.ok && Array.isArray(dynToday.data?.dynamics), `共 ${dynToday.data?.dynamics?.length} 条`);

  // 11. A 个人资料 + 统计
  const me = await api('GET', '/api/me', { token: tokenA });
  check('A 资料+统计（total>=1, 有搭子）', me.data?.ok && me.data?.user && me.data?.partner && me.data?.stats?.total >= 1,
    `total=${me.data?.stats?.total} week=${me.data?.stats?.weekCount} streak=${me.data?.stats?.streak}`);

  // 12. A 设置定时提醒（给搭子）
  const rem = await api('POST', '/api/reminders', { token: tokenA, body: { targetId: userB.id, type: 'scheduled', time: '08:30', weekdays: 127, target_type: 'partner' } });
  check('A 设置定时提醒（搭子）', rem.data?.ok && rem.data?.reminder?.next_fire_at, rem.data?.reminder?.next_fire_at ? '已算下次触发' : rem.data?.error);

  // 13. 查询提醒列表
  const remList = await api('GET', '/api/reminders', { token: tokenA });
  check('提醒列表', remList.data?.ok && Array.isArray(remList.data?.reminders) && remList.data.reminders.length >= 1,
    `共 ${remList.data?.reminders?.length} 条`);

  // 14. B 也打卡 → 双方周榜计数
  const recB = await api('POST', '/api/records', { token: tokenB, body: { color: 'green', status: 'hard', shape: 1, note: '羊粪蛋' } });
  check('B 添加排便记录', recB.data?.ok && recB.data?.record?.id, recB.data?.error || 'ok');

  // 15. 排行榜（A 视角，含 A+B 计数）
  const lb = await api('GET', '/api/leaderboard', { token: tokenA });
  const board = lb.data?.leaderboard;
  check('双排周排行榜（双方计数）', lb.data?.ok && board && (board.count_a + board.count_b) >= 2,
    board ? `A=${board.count_a} B=${board.count_b}` : lb.data?.error);

  // 16. 登录态恢复（换设备登录取回搭子）
  const login = await api('POST', '/api/auth/login', { body: { username: 'alice', password: 'secret123' } });
  check('登录恢复（带搭子关系）', login.data?.ok && login.data?.user?.partner_id === userB.id, login.data?.user?.partner_id ? '搭子已恢复' : login.data?.error);

  // 17. 健康检查（pg-mem）
  const health = await api('GET', '/api/health');
  check('健康检查（db 连接正常）', health.data?.ok && health.data?.db?.ok, `mode=${health.data?.db?.mode}`);

  // 汇总
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n===== 冒烟测试结果：${passed}/${results.length} 通过 =====`);
  srv.kill('SIGKILL');
  process.exit(passed === results.length ? 0 : 1);
}

run().catch((e) => {
  console.error('冒烟测试异常:', e);
  srv.kill('SIGKILL');
  process.exit(1);
});
