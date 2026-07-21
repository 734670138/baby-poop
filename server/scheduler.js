// 宝宝上厕所 · 定时提醒调度器（node-cron）
// 每分钟扫描到期 reminders，通过 Socket 推送 + FCM 离线推送（Phase 3 接入）
import cron from 'node-cron';

// 计算下次触发时间戳
// weekdays 位掩码：bit0=周日(1), bit1=周一(2), bit2=周二(4), ..., bit6=周六(64), 127=每天
// time: "HH:mm"
export function computeNextFireAt(time, weekdays) {
  if (!time) return null;
  const [hh, mm] = time.split(':').map(Number);
  if (isNaN(hh) || isNaN(mm)) return null;
  const mask = weekdays ?? 127;
  const now = new Date();
  // 从今天开始往后找最多 8 天
  for (let i = 0; i < 8; i++) {
    const day = new Date(now);
    day.setDate(day.getDate() + i);
    day.setHours(hh, mm, 0, 0);
    const dow = day.getDay(); // 0=周日
    const bit = 1 << dow;
    if (mask & bit && day.getTime() > now.getTime()) {
      return day.getTime();
    }
  }
  return null;
}

export function startScheduler({ io, store, broadcastPair, isOnline }) {
  // 每分钟扫描到期提醒
  cron.schedule('* * * * *', async () => {
    try {
      const due = await store.listDueReminders();
      for (const r of due) {
        await fireReminder({ r, io, store, broadcastPair, isOnline });
      }
      if (due.length) console.log(`[scheduler] 触发 ${due.length} 条提醒`);
    } catch (e) {
      console.error('[scheduler] 扫描失败:', e.message);
    }
  });

  console.log('[scheduler] 定时提醒已启动（每分钟扫描到期提醒）');
}

async function fireReminder({ r, io, store, broadcastPair, isOnline }) {
  // 目标：partner 类型推给搭子，self 类型推给自己
  const target = r.target_type === 'partner' ? r.target_id : r.owner_id;
  const fromId = r.owner_id;

  // 作为一条 interaction 记录（type=remind），便于动态流展示
  const it = await store.addInteraction({
    from_id: fromId,
    to_id: target,
    type: 'remind',
    text: r.message,
  });

  // Socket 实时推送给双方
  await broadcastPair(fromId, 'interaction:new', { interaction: it, from: fromId });

  // 离线时 FCM 推送（Phase 3 接入 firebase-admin；未配置时跳过）
  if (!isOnline(target)) {
    try {
      const { sendFcm } = await import('./fcm.js');
      await sendFcm(target, { title: '⏰ 该拉屎啦', body: r.message });
    } catch {
      // fcm.js 未实现（Phase 3），静默跳过
    }
  }

  // 更新 last_fired_at + 计算下次 next_fire_at
  const nextFireAt = computeNextFireAt(r.time, r.weekdays);
  await store.updateReminder(r.id, {
    last_fired_at: Date.now(),
    next_fire_at: nextFireAt,
    enabled: nextFireAt !== null, // 无下次触发则禁用（防止重复触发）
  });
}
