import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { api, API_BASE } from '../api.js';
import { EMOJI_CHOICES, getStreakTitle } from '../data.js';
import Sheet from '../components/Sheet.jsx';
import LoginForm from '../components/LoginForm.jsx';
import ReminderSetter from '../components/ReminderSetter.jsx';

export default function Mine() {
  const { me, account, partner, stats, userId, refreshMe, unpair, showToast, logout } = useStore();
  const nav = useNavigate();
  const [emojiSheet, setEmojiSheet] = useState(false);
  const [reminderSheet, setReminderSheet] = useState(false);
  const [diag, setDiag] = useState(null);
  const testBackend = async () => {
    setDiag('测试中…');
    try {
      const r = await fetch(API_BASE + '/api/health');
      const j = await r.json();
      setDiag('OK · ' + JSON.stringify(j).slice(0, 140));
    } catch (e) {
      setDiag('FAIL · ' + e.message);
    }
  };
  const [name, setName] = useState(me?.nickname || '');
  const [editing, setEditing] = useState(false);

  const loggedIn = !!account;
  const title = getStreakTitle(stats.streak);

  const saveProfile = async (nickname, avatar_emoji) => {
    try {
      if (loggedIn) await api.updateProfile(nickname, avatar_emoji);
      else await api.register(userId, nickname, avatar_emoji);
      await refreshMe();
      showToast('资料已更新');
    } catch (e) {
      showToast(e.message);
    }
  };

  const saveName = () => {
    setEditing(false);
    saveProfile(name.trim() || '神秘宝子', me?.avatar_emoji);
  };

  const pickEmoji = (e) => {
    setEmojiSheet(false);
    saveProfile(me?.nickname, e);
  };

  // 未登录：显示登录表单 + 游客身份提示
  if (!loggedIn) {
    return (
      <div>
        <div className="page-head">
          <h1>👤 我的</h1>
          <div className="sub">宝子的小天地</div>
        </div>
        <LoginForm />
        <div className="card center" style={{ marginTop: 14, padding: 14 }}>
          <div className="muted" style={{ fontSize: 13 }}>游客模式 · ID：{userId?.slice(0, 8)}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>注册账号可备份资料与搭子关系</div>
        </div>
        <div className="card" style={{ marginTop: 12, padding: 12, fontSize: 12 }}>
          <div className="muted">调试 · 后端地址</div>
          <div style={{ wordBreak: 'break-all', marginTop: 4 }}>{API_BASE}</div>
          <button onClick={testBackend} style={{ marginTop: 8, fontSize: 12 }}>测试后端连通性</button>
          {diag && <div style={{ marginTop: 6, color: diag.startsWith('OK') ? '#2e7d32' : '#c62828', wordBreak: 'break-all' }}>{diag}</div>}
        </div>
        <div className="center" style={{ marginTop: 18 }}>
          <div className="slogan">一起拉屎，双倍快乐 💩</div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <h1>👤 我的</h1>
        <div className="sub">宝子的小天地</div>
      </div>

      <div className="mine-head">
        <button className="mine-emoji" onClick={() => setEmojiSheet(true)} aria-label="换头像">
          {me?.avatar_emoji || '💩'}
        </button>
        <div style={{ flex: 1, minWidth: 0 }}>
          {editing ? (
            <input className="input" autoFocus value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => e.key === 'Enter' && saveName()}
            />
          ) : (
            <div style={{ fontWeight: 700, fontSize: 22, display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
              onClick={() => { setName(me?.nickname || ''); setEditing(true); }}>
              {me?.nickname || '神秘宝子'} <span className="muted" style={{ fontSize: 14 }}>✏️</span>
            </div>
          )}
          <div className="muted">{title.emoji} {title.title} · @{account?.username}</div>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat"><div className="num">{stats.weekCount}</div><div className="lab">本周次数</div></div>
        <div className="stat"><div className="num">{stats.streak}</div><div className="lab">连续天数</div></div>
        <div className="stat"><div className="num">{stats.total}</div><div className="lab">累计次数</div></div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div className="row" onClick={() => nav('/partner')}>
          <span className="ri">💞</span><span className="rt">双排搭子</span>
          <span className="rd">{partner ? partner.nickname : '未绑定'} →</span>
        </div>
        <div className="row" onClick={() => nav('/achievements')}>
          <span className="ri">🏅</span><span className="rt">我的成就</span>
          <span className="rd">查看徽章墙 →</span>
        </div>
        <div className="row" onClick={() => setReminderSheet(true)}>
          <span className="ri">⏰</span><span className="rt">我的提醒</span>
          <span className="rd">设置定时 →</span>
        </div>
        {partner && (
          <div className="row" onClick={() => nav('/partner')}>
            <span className="ri">📣</span><span className="rt">提醒搭子</span>
            <span className="rd">去设置 →</span>
          </div>
        )}
        {partner && (
          <div className="row" onClick={async () => { await unpair(); showToast('已解除双排'); }}>
            <span className="ri">💔</span>
            <span className="rt" style={{ color: 'var(--red-danger)' }}>解除双排</span>
            <span className="rd">→</span>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 12, padding: 12, fontSize: 12 }}>
        <div className="muted">调试 · 后端地址</div>
        <div style={{ wordBreak: 'break-all', marginTop: 4 }}>{API_BASE}</div>
        <button onClick={testBackend} style={{ marginTop: 8, fontSize: 12 }}>测试后端连通性</button>
        {diag && <div style={{ marginTop: 6, color: diag.startsWith('OK') ? '#2e7d32' : '#c62828', wordBreak: 'break-all' }}>{diag}</div>}
      </div>
      <div className="center" style={{ marginTop: 18 }}>
        <button onClick={logout} style={{ background: 'none', border: 'none', color: '#999', fontSize: 13, cursor: 'pointer' }}>
          退出登录
        </button>
        <div className="slogan" style={{ marginTop: 8 }}>一起拉屎，双倍快乐 💩</div>
        <div className="muted">宝宝上厕所 v1.1</div>
      </div>

      <Sheet open={emojiSheet} title="选个头像 emoji" onClose={() => setEmojiSheet(false)}>
        <div className="swatch-row" style={{ justifyContent: 'center' }}>
          {EMOJI_CHOICES.map((e) => (
            <button key={e} className="btn-emoji" style={{ fontSize: 28 }} onClick={() => pickEmoji(e)}>{e}</button>
          ))}
        </div>
      </Sheet>

      <Sheet open={reminderSheet} title="⏰ 定时提醒自己拉屎" onClose={() => setReminderSheet(false)}>
        <ReminderSetter targetId={userId} targetType="self" onSaved={() => setReminderSheet(false)} />
      </Sheet>
    </div>
  );
}
