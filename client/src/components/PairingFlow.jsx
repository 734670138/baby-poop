import { useState } from 'react';
import { useStore } from '../store.jsx';

export default function PairingFlow({ onPaired }) {
  const { createPairing, joinPairing, showToast } = useStore();
  const [mode, setMode] = useState(null); // 'create' | 'join'
  const [code, setCode] = useState('');
  const [myCode, setMyCode] = useState('');
  const [busy, setBusy] = useState(false);

  const gen = async () => {
    setBusy(true);
    try {
      const c = await createPairing();
      setMyCode(c);
      setMode('create');
    } catch (e) {
      showToast(e.message);
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (!code.trim()) return showToast('请输入邀请码');
    setBusy(true);
    try {
      await joinPairing(code.trim().toUpperCase());
      showToast('配对成功！💞');
      onPaired?.();
    } catch (e) {
      showToast(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'create') {
    return (
      <div className="card">
        <div className="pair-hero">
          <div className="ph-emoji">📡</div>
          <h2>邀请码已生成</h2>
          <p className="muted">把下面这串码发给好友，TA 输入即可双排</p>
          <div className="pair-code">{myCode}</div>
          <button
            className="btn btn-ghost btn-block"
            onClick={() => {
              navigator.clipboard?.writeText(myCode);
              showToast('已复制邀请码');
            }}
          >
            📋 复制邀请码
          </button>
          <p className="muted" style={{ marginTop: 12 }}>
            等待好友加入中…（本页会自动刷新）
          </p>
        </div>
      </div>
    );
  }

  if (mode === 'join') {
    return (
      <div className="card">
        <div className="pair-hero">
          <div className="ph-emoji">🔑</div>
          <h2>输入邀请码</h2>
          <input
            className="input center"
            style={{ fontFamily: 'var(--font-title)', fontSize: 28, letterSpacing: 6, textTransform: 'uppercase' }}
            placeholder="ABCD"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={4}
          />
          <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} onClick={join} disabled={busy}>
            {busy ? '配对中…' : '💞 确认双排'}
          </button>
          <button className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => setMode(null)}>
            返回
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="pair-hero">
        <div className="ph-emoji">💞</div>
        <h2>找个双排搭子</h2>
        <p className="muted">一个人拉屎多孤单，拉个搭子一起快乐</p>
        <div className="pair-steps">
          <div className="pair-step">
            <div className="pe">📡</div>
            你生成邀请码
          </div>
          <div className="pair-step">
            <div className="pe">🔑</div>
            好友输入码
          </div>
          <div className="pair-step">
            <div className="pe">💩</div>
            一起双排
          </div>
        </div>
        <button className="btn btn-primary btn-block" onClick={gen} disabled={busy}>
          📡 生成我的邀请码
        </button>
        <button className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => setMode('join')}>
          🔑 我有邀请码
        </button>
      </div>
    </div>
  );
}
