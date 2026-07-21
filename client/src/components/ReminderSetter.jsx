import { useState } from 'react';
import { useStore } from '../store.jsx';

// 星期位掩码：bit0=周日(1), bit1=周一(2), ..., bit6=周六(64)
const DAYS = [
  { label: '日', bit: 1 }, { label: '一', bit: 2 }, { label: '二', bit: 4 },
  { label: '三', bit: 8 }, { label: '四', bit: 16 }, { label: '五', bit: 32 }, { label: '六', bit: 64 },
];

export default function ReminderSetter({ targetId, targetType = 'self', onSaved }) {
  const { addReminder, showToast } = useStore();
  const [time, setTime] = useState('08:00');
  const [weekdays, setWeekdays] = useState(127);
  const [saving, setSaving] = useState(false);

  const toggleDay = (bit) => setWeekdays((prev) => (prev & bit ? prev & ~bit : prev | bit));

  const save = async () => {
    if (!time) return showToast('请选择时间');
    if (weekdays === 0) return showToast('至少选一天');
    setSaving(true);
    try {
      await addReminder(targetId, '该去拉屎啦，别憋着！', {
        type: 'scheduled',
        time,
        weekdays,
        target_type: targetType,
      });
      // 原生平台：同步注册本地通知（app 关闭也能响；Web 端跳过）
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (Capacitor.isNativePlatform()) {
          const { LocalNotifications } = await import('@capacitor/local-notifications');
          const [hh, mm] = time.split(':').map(Number);
          const fireAt = new Date();
          fireAt.setHours(hh, mm, 0, 0);
          if (fireAt.getTime() <= Date.now()) fireAt.setDate(fireAt.getDate() + 1);
          await LocalNotifications.schedule({
            notifications: [{
              id: Math.floor(Math.random() * 100000) + 1,
              title: '⏰ 该拉屎啦',
              body: '该去拉屎啦，别憋着！',
              schedule: { at: fireAt, repeats: true, every: 'day' },
            }],
          });
        }
      } catch (e) {
        console.warn('[local-notifications] 注册失败:', e.message);
      }
      showToast('定时提醒已设置 ⏰');
      onSaved?.();
    } catch (e) {
      showToast(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span className="muted" style={{ fontSize: 13 }}>每天</span>
        <input
          type="time"
          className="input"
          style={{ width: 120 }}
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
        <span className="muted" style={{ fontSize: 13 }}>提醒{targetType === 'partner' ? '搭子' : '自己'}</span>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {DAYS.map((d) => {
          const on = weekdays & d.bit;
          return (
            <button
              key={d.bit}
              onClick={() => toggleDay(d.bit)}
              style={{
                width: 34, height: 34, borderRadius: 8, border: 'none',
                background: on ? '#6c5ce7' : '#f0ebe8',
                color: on ? '#fff' : '#666',
                fontWeight: 600, fontSize: 13, cursor: 'pointer',
              }}
            >
              {d.label}
            </button>
          );
        })}
      </div>
      <button className="btn btn-primary btn-block" disabled={saving} onClick={save}>
        {saving ? '保存中...' : '✅ 设置定时提醒'}
      </button>
    </div>
  );
}
