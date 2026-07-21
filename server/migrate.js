// 宝宝上厕所 · 一次性数据迁移脚本（data.json → PostgreSQL）
// 用法：node server/migrate.js
// 设计：幂等（按 id upsert，可重复执行）；迁移前会自动备份 data.json 为 data.json.bak
// 对账：迁移后打印各表计数，与源 JSON 比对

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, withTransaction } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'data.json');
const BAK_FILE = path.join(__dirname, 'data.json.bak');

// 把记录对象拍平成 [columns, values] 便于构建 upsert
function upsertParts(table, row, conflictCol = 'id') {
  const cols = Object.keys(row);
  const vals = cols.map((c) => row[c]);
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
  const colList = cols.join(', ');
  const updateList = cols
    .filter((c) => c !== conflictCol)
    .map((c) => `${c} = EXCLUDED.${c}`)
    .join(', ');
  return {
    text: `INSERT INTO ${table} (${colList}) VALUES (${placeholders})
           ON CONFLICT (${conflictCol}) DO UPDATE SET ${updateList}`,
    values: vals,
  };
}

async function main() {
  // 1. 检查 data.json 是否存在
  if (!fs.existsSync(DATA_FILE)) {
    console.log('[migrate] 未找到 data.json，无需迁移（可能是全新部署）');
    return;
  }

  // 2. 备份
  fs.copyFileSync(DATA_FILE, BAK_FILE);
  console.log(`[migrate] 已备份 data.json → ${BAK_FILE}`);

  // 3. 读取
  const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const users = raw.users || {};          // {id -> {...}}
  const pairings = raw.pairings || {};   // {code -> {...}}
  const records = raw.records || [];
  const interactions = raw.interactions || [];
  const reminders = raw.reminders || [];

  console.log('[migrate] 源数据计数:', {
    users: Object.keys(users).length,
    pairings: Object.keys(pairings).length,
    records: records.length,
    interactions: interactions.length,
    reminders: reminders.length,
  });

  // 4. 迁移（事务）
  await withTransaction(async (client) => {
    // 4.1 users：先插入（partner_id 暂置 null，后续 update）
    const userIds = Object.keys(users);
    for (const id of userIds) {
      const u = users[id];
      // 兼容老数据：created_at 可能缺失
      const row = {
        id,
        account_id: u.account_id || null,
        nickname: u.nickname || '神秘宝子',
        avatar_emoji: u.avatar_emoji || '💩',
        device_id: u.device_id || null,
        partner_id: null, // 先空，下一步 update
        fcm_token: u.fcm_token || null,
        created_at: u.created_at || Date.now(),
      };
      await client.query(upsertParts('users', row).text, upsertParts('users', row).values);
    }
    // 4.2 更新 users.partner_id（自引用，独立 update 避免约束冲突）
    for (const id of userIds) {
      const u = users[id];
      if (u.partner_id) {
        await client.query('UPDATE users SET partner_id = $1 WHERE id = $2', [u.partner_id, id]);
      }
    }

    // 4.3 pairings
    for (const code of Object.keys(pairings)) {
      const p = pairings[code];
      const row = {
        code,
        inviter_id: p.inviter_id,
        invitee_id: p.invitee_id || null,
        status: p.status || 'pending',
        created_at: p.created_at || Date.now(),
      };
      await client.query(upsertParts('pairings', row, 'code').text, upsertParts('pairings', row, 'code').values);
    }

    // 4.4 records
    for (const r of records) {
      const row = {
        id: r.id,
        user_id: r.user_id,
        time: r.time || Date.now(),
        color: r.color || 'brown',
        status: r.status || 'smooth',
        shape: Number(r.shape) || 4,
        note: r.note || '',
        created_at: r.created_at || Date.now(),
      };
      await client.query(upsertParts('records', row).text, upsertParts('records', row).values);
    }

    // 4.5 interactions
    for (const it of interactions) {
      const row = {
        id: it.id,
        from_id: it.from_id,
        to_id: it.to_id,
        type: it.type,
        text: it.text || '',
        created_at: it.created_at || Date.now(),
      };
      await client.query(upsertParts('interactions', row).text, upsertParts('interactions', row).values);
    }

    // 4.6 reminders（兼容老数据：补默认字段）
    for (const r of reminders) {
      const row = {
        id: r.id,
        owner_id: r.owner_id,
        target_id: r.target_id,
        type: r.type || 'instant',
        fire_at: r.fire_at ? Number(r.fire_at) : null,
        time: r.time || null,
        weekdays: Number(r.weekdays) || 127,
        target_type: r.target_type || 'self',
        next_fire_at: r.next_fire_at ? Number(r.next_fire_at) : null,
        last_fired_at: r.last_fired_at ? Number(r.last_fired_at) : null,
        message: r.message || '该去拉屎啦，别憋着！',
        enabled: r.enabled !== false,
        created_at: r.created_at || Date.now(),
      };
      await client.query(upsertParts('reminders', row).text, upsertParts('reminders', row).values);
    }
  });

  // 5. 对账（计数比对）
  const tables = ['users', 'pairings', 'records', 'interactions', 'reminders'];
  console.log('[migrate] 迁移完成，对账结果:');
  for (const t of tables) {
    const r = await pool.query(`SELECT COUNT(*)::int AS n FROM ${t}`);
    const dbCount = r.rows[0].n;
    const jsonCount =
      t === 'users' || t === 'pairings'
        ? Object.keys(raw[t]).length
        : raw[t].length;
    const mark = dbCount === jsonCount ? '✅' : '❌';
    console.log(`  ${mark} ${t}: DB=${dbCount}, JSON=${jsonCount}`);
  }

  console.log('[migrate] 全部完成。原 data.json 已保留（未删除），可在确认无误后手动清理。');
  await pool.end();
}

main().catch((e) => {
  console.error('[migrate] 迁移失败:', e);
  pool.end();
  process.exit(1);
});
