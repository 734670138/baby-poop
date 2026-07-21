// 宝宝上厕所 · 常量数据（颜色 / 状态 / Bristol 形状 / 道具文案库 / 成就定义）

export const COLORS = [
  { key: 'brown', label: '巧克力棕', color: '#6B4423' },
  { key: 'gold', label: '金黄', color: '#FFD23F' },
  { key: 'green', label: '墨绿', color: '#2BD96F' },
  { key: 'black', label: '沥青黑', color: '#2A2118' },
  { key: 'red', label: '番茄红', color: '#D9483B' },
  { key: 'gray', label: '水泥灰', color: '#9A8C7A' },
];

export const STATUSES = [
  { key: 'smooth', label: '顺畅', tone: 'green' },
  { key: 'hard', label: '偏硬', tone: 'yellow' },
  { key: 'soft', label: '偏软', tone: '' },
  { key: 'constipated', label: '便秘', tone: 'red' },
  { key: 'diarrhea', label: '腹泻', tone: 'red' },
];

export const BRISTOL = [
  { n: 1, emoji: '💠', label: '硬球' },
  { n: 2, emoji: '🌭', label: '结块' },
  { n: 3, emoji: '🥖', label: '裂纹' },
  { n: 4, emoji: '🍌', label: '顺滑' },
  { n: 5, emoji: '🟤', label: '软块' },
  { n: 6, emoji: '🌽', label: '糊糊' },
  { n: 7, emoji: '💦', label: '水崩' },
];

export const PROPS = [
  {
    key: 'encourage',
    emoji: '💪',
    label: '鼓励',
    cls: 'yellow',
    texts: ['冲鸭！一泻千里！', '别怂，屎在等你', '深吸一口气，放松', '你是最会拉的宝宝', '稳住，马上就通了'],
  },
  {
    key: 'heart',
    emoji: '💖',
    label: '爱心',
    cls: 'pink',
    texts: ['爱心已送达，拉得安心', '摸摸头，我陪你', '爱你喔，顺畅点', '给你一个大抱抱'],
  },
  {
    key: 'toilet_paper',
    emoji: '🧻',
    label: '纸巾',
    cls: 'green',
    texts: ['纸巾已备好，擦擦擦', '别光拉不擦哈', '纸管够，放心拉', '擦屁屁专用纸'],
  },
  {
    key: 'celebrate',
    emoji: '🎉',
    label: '庆祝',
    cls: 'yellow',
    texts: ['恭喜你，屎来运转！', '庆祝这完美的时刻！', '双排胜利，干杯！', '值得开香槟的一坨'],
  },
  {
    key: 'occupy',
    emoji: '🚽',
    label: '夺坑',
    cls: 'green',
    texts: ['坑位已被我占领！', '我先蹲为敬', '马桶是我的王座', '别抢，这个坑归我'],
  },
  {
    key: 'bless',
    emoji: '💩',
    label: '屎力加持',
    cls: 'pink',
    texts: ['赐你屎力，一鼓作气！', '屎神保佑你顺畅', '加持完毕，放心拉', '屎力满格，冲鸭'],
  },
  {
    key: 'sleep',
    emoji: '😴',
    label: '催睡',
    cls: '',
    texts: ['别刷手机了，睡吧明天好拉', '早睡早起好拉屎', '梦里什么都有，去睡吧', '熬夜伤肠，快去睡'],
  },
];

export const REMIND_TEXTS = [
  '该去拉屎啦，别憋着！',
  '定时提醒：去蹲坑！',
  '憋着伤身，快去！',
  '便意来了别忍，冲！',
];

export const EMOJI_CHOICES = ['💩', '🚽', '🌟', '🐻', '🐱', '🐰', '🦄', '🍑', '🔥', '💎', '🐸', '🐼'];

// 成就定义（与后端 achievements.js 的 ACHIEVEMENTS 保持一致）
export const ACHIEVEMENT_DEFS = [
  { code: 'first_poop', emoji: '🎉', name: '初屎记录', desc: '完成第一次打卡' },
  { code: 'streak_7', emoji: '🔥', name: '一周连胜', desc: '连续 7 天打卡' },
  { code: 'streak_30', emoji: '👑', name: '月度屎王', desc: '连续 30 天打卡' },
  { code: 'first_double', emoji: '💞', name: '双排启航', desc: '首次配对搭子' },
  { code: 'poop_master', emoji: '💩', name: '屎学家', desc: '累计打卡 100 次' },
  { code: 'bristol_perfect', emoji: '🍌', name: '完美 Bristol', desc: '最近 5 次都是 Bristol 4 型' },
  { code: 'night_owl', emoji: '🦉', name: '夜屎达人', desc: '凌晨(0-5 点)打卡 3 次' },
  { code: 'early_bird', emoji: '🐦', name: '早起拉屎', desc: '早晨(5-9 点)打卡 5 次' },
];

// 连续打卡称号（streak 阈值 → 称号 + emoji）
export const STREAK_TITLES = [
  { min: 30, title: '屎王', emoji: '👑' },
  { min: 14, title: '蹲坑达人', emoji: '💎' },
  { min: 7, title: '规律宝宝', emoji: '🔥' },
  { min: 3, title: '小有毅力', emoji: '🦄' },
  { min: 0, title: '新手宝子', emoji: '💩' },
];

export function getStreakTitle(streak) {
  return STREAK_TITLES.find((s) => streak >= s.min) || STREAK_TITLES[STREAK_TITLES.length - 1];
}

export const colorOf = (key) => COLORS.find((c) => c.key === key) || COLORS[0];
export const statusOf = (key) => STATUSES.find((s) => s.key === key) || STATUSES[0];
export const bristolOf = (n) => BRISTOL.find((b) => b.n === Number(n)) || BRISTOL[3];
export const achievementDef = (code) => ACHIEVEMENT_DEFS.find((a) => a.code === code);

// 互动 toast 文案
export function interactionToast(it) {
  const from = it.from_name || '搭子';
  switch (it.type) {
    case 'heart':
      return `💖 ${from}给你爱心：${it.text || '拉得安心'}`;
    case 'encourage':
      return `💪 ${from}鼓励你：${it.text || '冲鸭'}`;
    case 'toilet_paper':
      return `🧻 ${from}送纸巾：${it.text || '擦擦擦'}`;
    case 'celebrate':
      return `🎉 ${from}为你庆祝：${it.text || '屎来运转'}`;
    case 'occupy':
      return `🚽 ${from}喊话：${it.text || '坑位已占'}`;
    case 'bless':
      return `💩 ${from}赐你屎力：${it.text || '一鼓作气'}`;
    case 'sleep':
      return `😴 ${from}催你睡觉：${it.text || '别熬夜'}`;
    case 'remind':
      return `⏰ ${from}喊你去拉屎：${it.text || '别憋着！'}`;
    default:
      return `收到${from}的消息`;
  }
}

// 时间格式化
export function fmtTime(ts) {
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (sameDay) return `${hh}:${mm}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return `昨天 ${hh}:${mm}`;
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

export function isToday(ts) {
  const d = new Date(ts);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
}
