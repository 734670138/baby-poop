// 宝宝上厕所 · 成就规则引擎
// 在每次 addRecord 后调用 checkAchievements(userId)，检查并解锁新成就
import * as store from './store.js';

// 成就定义：code, emoji, name, desc, check(user, stats, partner, recentRecords) -> bool
const ACHIEVEMENTS = [
  { code: 'first_poop', emoji: '🎉', name: '初屎记录', desc: '完成第一次打卡',
    check: (u, s) => s.total >= 1 },
  { code: 'streak_7', emoji: '🔥', name: '一周连胜', desc: '连续 7 天打卡',
    check: (u, s) => s.streak >= 7 },
  { code: 'streak_30', emoji: '👑', name: '月度屎王', desc: '连续 30 天打卡',
    check: (u, s) => s.streak >= 30 },
  { code: 'first_double', emoji: '💞', name: '双排启航', desc: '首次配对搭子',
    check: (u, s, p) => !!p },
  { code: 'poop_master', emoji: '💩', name: '屎学家', desc: '累计打卡 100 次',
    check: (u, s) => s.total >= 100 },
  { code: 'bristol_perfect', emoji: '🍌', name: '完美 Bristol', desc: '最近 5 次都是 Bristol 4 型',
    check: (u, s, p, recs) => recs.length >= 5 && recs.slice(0, 5).every((r) => Number(r.shape) === 4) },
  { code: 'night_owl', emoji: '🦉', name: '夜屎达人', desc: '凌晨(0-5 点)打卡 3 次',
    check: (u, s, p, recs) => recs.filter((r) => new Date(Number(r.time)).getHours() < 6).length >= 3 },
  { code: 'early_bird', emoji: '🐦', name: '早起拉屎', desc: '早晨(5-9 点)打卡 5 次',
    check: (u, s, p, recs) => recs.filter((r) => { const h = new Date(Number(r.time)).getHours(); return h >= 5 && h < 10; }).length >= 5 },
];

// 检查并解锁新成就，返回新解锁的成就列表（含元数据，供前端飘屏展示）
export async function checkAchievements(userId) {
  const user = await store.getUser(userId);
  if (!user) return [];
  const stats = await store.getUserStats(userId);
  const partner = await store.getPartner(userId);
  const records = await store.listRecords({ userId, scope: 'mine' });
  const recentRecords = records.slice(0, 10); // 取最近 10 条用于检查

  const unlocked = await store.listAchievements(userId);
  const unlockedCodes = new Set(unlocked.map((a) => a.code));

  const newlyUnlocked = [];
  for (const ach of ACHIEVEMENTS) {
    if (unlockedCodes.has(ach.code)) continue;
    try {
      const met = ach.check(user, stats, partner, recentRecords);
      if (met) {
        const result = await store.unlockAchievement(userId, ach.code);
        if (result) {
          newlyUnlocked.push({ ...ach, unlocked_at: Number(result.unlocked_at) });
        }
      }
    } catch (e) {
      console.error('[achievements] 检查失败', ach.code, e.message);
    }
  }
  return newlyUnlocked;
}

// 导出成就定义（供 /api/achievements/meta 接口返回给前端展示徽章墙）
export const ACHIEVEMENT_DEFS = ACHIEVEMENTS;
