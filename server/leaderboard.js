// 宝宝上厕所 · 双排搭子周排行榜
// 每次 addRecord 后实时更新当前周榜；每周一 0:05 结算上周胜负
import cron from 'node-cron';
import { query } from './db.js';

// 计算本周一 0 点时间戳
export function getWeekStart() {
  const dow = (new Date().getDay() + 6) % 7; // 周一=0
  const ws = new Date();
  ws.setHours(0, 0, 0, 0);
  ws.setDate(ws.getDate() - dow);
  return ws.getTime();
}

// 更新用户所在搭子对的当前周榜（实时，每次打卡后调用）
export async function updateLeaderboardForUser(userId, store) {
  const partner = await store.getPartner(userId);
  if (!partner) return;
  const pairKey = store.pairRoom(userId, partner.id);
  const weekStart = getWeekStart();

  // 统计双方本周打卡次数
  const myRecords = await store.listRecords({ userId, scope: 'mine' });
  const partnerRecords = await store.listRecords({ userId: partner.id, scope: 'mine' });
  const myWeekCount = myRecords.filter((r) => Number(r.created_at) >= weekStart).length;
  const partnerWeekCount = partnerRecords.filter((r) => Number(r.created_at) >= weekStart).length;

  // pairRoom 用 sort 后拼接，user_a_id 取 id 较小的，与 pairKey 排序一致
  const [aId, bId] = [userId, partner.id].sort();
  const countA = aId === userId ? myWeekCount : partnerWeekCount;
  const countB = aId === userId ? partnerWeekCount : myWeekCount;

  // 手动 upsert（先查后插/更，兼容 pg-mem，生产 PG 同样适用）
  const existing = await store.getLeaderboard(pairKey, weekStart);
  if (existing) {
    await store.updateLeaderboard(existing.id, { count_a: countA, count_b: countB, winner_id: null });
  } else {
    await store.upsertLeaderboard({
      pair_key: pairKey,
      week_start: weekStart,
      user_a_id: aId,
      user_b_id: bId,
      count_a: countA,
      count_b: countB,
      winner_id: null, // 本周未结束，不标记 winner
    });
  }
}

// 每周一 0:05 结算上周胜负（标记 winner_id）
export function startLeaderboardCron({ store }) {
  cron.schedule('5 0 * * 1', async () => {
    try {
      const thisWeek = getWeekStart();
      // 批量结算：本周之前的、未标记 winner 的记录
      const r = await query(`
        UPDATE leaderboard SET winner_id = CASE
          WHEN count_a > count_b THEN user_a_id
          WHEN count_b > count_a THEN user_b_id
          ELSE NULL
        END
        WHERE winner_id IS NULL AND week_start < $1
      `, [thisWeek]);
      console.log(`[leaderboard] 结算上周胜负：${r.rowCount} 对搭子`);
    } catch (e) {
      console.error('[leaderboard] 结算失败:', e.message);
    }
  });
  console.log('[leaderboard] 周榜结算已启动（每周一 0:05）');
}
