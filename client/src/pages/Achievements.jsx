import { useStore } from '../store.jsx';
import { ACHIEVEMENT_DEFS } from '../data.js';
import AchievementBadge from '../components/AchievementBadge.jsx';

export default function Achievements() {
  const { achievements } = useStore();
  const unlockedMap = {};
  for (const a of achievements) unlockedMap[a.code] = a;

  return (
    <div>
      <div className="page-head">
        <h1>🏅 成就墙</h1>
        <div className="sub">已解锁 {achievements.length} / {ACHIEVEMENT_DEFS.length}</div>
      </div>

      <div className="card center" style={{ padding: 14, marginBottom: 14 }}>
        <div style={{ fontSize: 32, marginBottom: 4 }}>🏆</div>
        <div style={{ fontWeight: 700 }}>屎力进阶之路</div>
        <div className="muted" style={{ fontSize: 13 }}>每次打卡都可能解锁新成就</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
        {ACHIEVEMENT_DEFS.map((def) => {
          const ach = unlockedMap[def.code];
          const unlocked = !!ach;
          return (
            <div key={def.code} style={{ opacity: unlocked ? 1 : 0.45, filter: unlocked ? 'none' : 'grayscale(0.8)' }}>
              {unlocked ? (
                <AchievementBadge achievement={ach} />
              ) : (
                <div style={{
                  display: 'flex', flexDirection: 'column', alignItems: 'center',
                  padding: 12, borderRadius: 12, background: '#f0ebe8', textAlign: 'center',
                }}>
                  <div style={{ fontSize: 36, marginBottom: 4 }}>🔒</div>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 2 }}>{def.name}</div>
                  <div className="muted" style={{ fontSize: 11 }}>{def.desc}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
