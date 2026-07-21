import { useState } from 'react';
import { useStore } from '../store.jsx';
import RecordCard from '../components/RecordCard.jsx';
import RecordForm from '../components/RecordForm.jsx';
import Sheet from '../components/Sheet.jsx';

export default function Records() {
  const { me, partner, records, stats, userId } = useStore();
  const [sheet, setSheet] = useState(false);
  const mine = records.filter((r) => r.user_id === userId);

  return (
    <div>
      <div className="page-head">
        <h1>📒 我的记录</h1>
        <div className="sub">肠道健康，一目了然</div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="num">{stats.weekCount}</div>
          <div className="lab">本周次数</div>
        </div>
        <div className="stat">
          <div className="num">{stats.streak}</div>
          <div className="lab">连续天数</div>
        </div>
        <div className="stat">
          <div className="num">{stats.total}</div>
          <div className="lab">累计次数</div>
        </div>
      </div>

      {mine.length === 0 ? (
        <div className="card empty">
          <div className="ee">🧻</div>还没有记录，点右下角「＋」开启第一次
        </div>
      ) : (
        mine.map((r) => <RecordCard key={r.id} record={r} meId={userId} me={me} partner={partner} />)
      )}

      <button className="fab" onClick={() => setSheet(true)} aria-label="记一笔">
        ＋
      </button>
      <Sheet open={sheet} title="记一笔 💩" onClose={() => setSheet(false)}>
        <RecordForm onDone={() => setSheet(false)} />
      </Sheet>
    </div>
  );
}
