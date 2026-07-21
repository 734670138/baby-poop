import { useState } from 'react';
import { useStore } from '../store.jsx';
import { isToday, PROPS, REMIND_TEXTS } from '../data.js';
import PairingFlow from '../components/PairingFlow.jsx';
import PropButton from '../components/PropButton.jsx';
import DynamicItem from '../components/DynamicItem.jsx';
import Leaderboard from '../components/Leaderboard.jsx';
import ReminderSetter from '../components/ReminderSetter.jsx';
import Sheet from '../components/Sheet.jsx';

export default function Partner() {
  const { me, partner, partnerOnline, dynamics, userId, unpair, addReminder, showToast } = useStore();
  const [tab, setTab] = useState('today');
  const [reminderSheet, setReminderSheet] = useState(false);

  if (!partner) {
    return (
      <div>
        <div className="page-head">
          <h1>💞 双排搭子</h1>
          <div className="sub">一起拉屎，双倍快乐</div>
        </div>
        <PairingFlow />
        <div className="card center" style={{ marginTop: 14 }}>
          <div className="slogan">一起拉屎，双倍快乐 💩💩</div>
        </div>
      </div>
    );
  }

  const bond = Math.min(100, dynamics.length * 6 + 10);
  const list = dynamics.filter((d) => (tab === 'today' ? isToday(d.created_at) : true));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  const remind = async () => {
    try {
      await addReminder(partner.id, pick(REMIND_TEXTS));
      showToast('已提醒 ' + partner.nickname + ' 去拉屎 ⏰');
    } catch (e) {
      showToast(e.message);
    }
  };

  return (
    <div>
      <div className="page-head">
        <h1>💞 双排搭子</h1>
        <div className="sub">一起拉屎，双倍快乐</div>
      </div>

      <div className="card partner-card">
        <div className="partner-emoji">{partner.avatar_emoji}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 18 }}>{partner.nickname}</div>
          <span className={`badge ${partnerOnline ? 'green' : ''}`}>
            <span className={'dot' + (partnerOnline ? '' : ' off')}></span>
            {partnerOnline ? '在线蹲坑中' : '离线'}
          </span>
          <div className="bond">
            <div className="bond-top">
              <span>默契值</span>
              <span>{bond}%</span>
            </div>
            <div className="bond-bar">
              <div className="bond-fill" style={{ width: bond + '%' }}></div>
            </div>
          </div>
        </div>
        <button className="sheet-close" onClick={unpair} aria-label="解除双排">✕</button>
      </div>

      <Leaderboard />

      <div className="card">
        <h3 style={{ marginBottom: 10 }}>给搭子加点料</h3>
        <div className="prop-row">
          {PROPS.map((p) => (
            <PropButton key={p.key} prop={p} />
          ))}
        </div>
      </div>

      <div className="card remind-card">
        <div className="rc-title">⏰ 提醒搭子别憋着</div>
        <button className="btn btn-primary btn-block" onClick={remind}>
          📣 提醒 TA 现在去拉屎
        </button>
        <button className="btn btn-block" style={{ marginTop: 8, background: '#f0ebe8', color: '#333' }} onClick={() => setReminderSheet(true)}>
          📅 设置定时提醒搭子
        </button>
        <p className="muted" style={{ marginTop: 8, textAlign: 'center' }}>
          搭子也能随时提醒你，互相监督不憋屎
        </p>
      </div>

      <div className="card">
        <div className="seg" style={{ marginBottom: 10 }}>
          <button className={tab === 'today' ? 'active' : ''} onClick={() => setTab('today')}>今天</button>
          <button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>全部</button>
        </div>
        {list.length === 0 ? (
          <div className="empty">
            <div className="ee">🌟</div>
            {tab === 'today' ? '今天还没有动态' : '还没有互动记录'}
          </div>
        ) : (
          list.map((d) => <DynamicItem key={d.id} item={d} meId={userId} me={me} partner={partner} />)
        )}
      </div>

      <Sheet open={reminderSheet} title="📅 定时提醒搭子拉屎" onClose={() => setReminderSheet(false)}>
        <ReminderSetter targetId={partner.id} targetType="partner" onSaved={() => setReminderSheet(false)} />
      </Sheet>
    </div>
  );
}
