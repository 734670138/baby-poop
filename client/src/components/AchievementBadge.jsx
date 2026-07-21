import { achievementDef } from '../data.js';

export default function AchievementBadge({ achievement }) {
  const def = achievementDef(achievement.code) || {};
  const ts = achievement.unlocked_at ? new Date(Number(achievement.unlocked_at)) : null;
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      padding: 12, borderRadius: 12, background: '#f0ebe8', textAlign: 'center',
    }}>
      <div style={{ fontSize: 36, marginBottom: 4 }}>{def.emoji || '🏅'}</div>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{def.name || achievement.code}</div>
      <div className="muted" style={{ fontSize: 11 }}>{def.desc}</div>
      {ts && (
        <div className="muted" style={{ fontSize: 10, marginTop: 4 }}>
          {ts.getMonth() + 1}/{ts.getDate()} 解锁
        </div>
      )}
    </div>
  );
}
