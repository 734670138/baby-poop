import { useState, useEffect } from 'react';
import { useStore } from '../store.jsx';
import { api } from '../api.js';

export default function Leaderboard() {
  const { me, partner, userId } = useStore();
  const [lb, setLb] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId || !partner) { setLoading(false); return; }
    api.leaderboard(userId)
      .then((data) => setLb(data.leaderboard))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [userId, partner]);

  if (loading) return <div className="muted" style={{ padding: 12, textAlign: 'center' }}>加载中...</div>;
  if (!lb) return null;

  const myCount = lb.user_a_id === userId ? lb.count_a : lb.count_b;
  const partnerCount = lb.user_a_id === userId ? lb.count_b : lb.count_a;
  const myWin = myCount > partnerCount;
  const tie = myCount === partnerCount;

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 10 }}>🏆 本周战况</div>
      <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 28 }}>{me?.avatar_emoji || '💩'}</div>
          <div className="muted" style={{ fontSize: 12, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{me?.nickname || '我'}</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: myWin ? '#6c5ce7' : 'inherit' }}>{myCount}</div>
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, color: '#aaa' }}>VS</div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 28 }}>{partner?.avatar_emoji || '💩'}</div>
          <div className="muted" style={{ fontSize: 12, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{partner?.nickname || '搭子'}</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: !myWin && !tie ? '#6c5ce7' : 'inherit' }}>{partnerCount}</div>
        </div>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 8, textAlign: 'center' }}>
        {tie ? '势均力敌，继续冲！' : myWin ? `🎉 你领先 ${myCount - partnerCount} 次` : `加油，差 ${partnerCount - myCount} 次就追平`}
      </div>
    </div>
  );
}
