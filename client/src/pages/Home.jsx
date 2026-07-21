import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { isToday } from '../data.js';
import RecordCard from '../components/RecordCard.jsx';
import RecordForm from '../components/RecordForm.jsx';
import Sheet from '../components/Sheet.jsx';
import PairingFlow from '../components/PairingFlow.jsx';
import DynamicItem from '../components/DynamicItem.jsx';

export default function Home() {
  const { me, partner, partnerOnline, records, dynamics, userId } = useStore();
  const [sheet, setSheet] = useState(false);
  const nav = useNavigate();

  const myToday = records.filter((r) => r.user_id === userId && isToday(r.created_at)).length;
  const todayDyn = dynamics.filter((d) => isToday(d.created_at)).slice(0, 3);

  return (
    <div>
      <div className="page-head">
        <h1 className="greet">嗨，{me?.nickname || '宝子'} 👋</h1>
        <div className="sub">今天也要拉得顺顺利利哦</div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <span className={`badge ${myToday > 0 ? 'yellow' : 'red'}`}>
          {myToday > 0 ? '✅ 今日已报到' : '⏳ 今日还没拉'}
        </span>
        {partner && (
          <span className={`badge ${partnerOnline ? 'green' : ''}`}>
            <span className={'dot' + (partnerOnline ? '' : ' off')}></span>
            {partner.nickname}
            {partnerOnline ? ' 在线' : ' 离线'}
          </span>
        )}
      </div>

      {!partner && (
        <>
          <PairingFlow />
          <div className="card center" style={{ marginTop: 14 }}>
            <div className="slogan">一起拉屎，双倍快乐 💩💩</div>
          </div>
        </>
      )}

      <h3 style={{ margin: '6px 4px 10px' }}>最近排便</h3>
      {records.length === 0 ? (
        <div className="card empty">
          <div className="ee">🚽</div>还没有记录，点右下角「＋」记一笔吧
        </div>
      ) : (
        records.slice(0, 6).map((r) => (
          <RecordCard key={r.id} record={r} meId={userId} me={me} partner={partner} />
        ))
      )}

      {partner && (
        <div className="card" style={{ marginTop: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <h3>今日动态</h3>
            <button
              className="btn-ghost"
              style={{ borderRadius: 999, padding: '6px 12px', fontSize: 13, boxShadow: 'none' }}
              onClick={() => nav('/partner')}
            >
              查看全部 →
            </button>
          </div>
          {todayDyn.length === 0 ? (
            <div className="muted" style={{ padding: '8px 0' }}>
              今天还没有互动，去搭子页送个爱心吧 💖
            </div>
          ) : (
            todayDyn.map((d) => <DynamicItem key={d.id} item={d} meId={userId} me={me} partner={partner} />)
          )}
        </div>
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
