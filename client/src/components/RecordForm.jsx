import { useState } from 'react';
import { COLORS, STATUSES, BRISTOL } from '../data.js';
import { useStore } from '../store.jsx';

export default function RecordForm({ onDone }) {
  const { addRecord, showToast } = useStore();
  const [color, setColor] = useState('brown');
  const [status, setStatus] = useState('smooth');
  const [shape, setShape] = useState(4);
  const [note, setNote] = useState('');
  const [time, setTime] = useState(() => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await addRecord({ time: new Date(time).getTime(), color, status, shape: Number(shape), note });
      showToast('记好啦！💩 拉得开心');
      onDone?.();
    } catch (e) {
      showToast(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="field">
        <label className="label">颜色</label>
        <div className="swatch-row">
          {COLORS.map((c) => (
            <button
              key={c.key}
              className={'swatch' + (c.key === color ? ' active' : '')}
              style={{ background: c.color }}
              onClick={() => setColor(c.key)}
              aria-label={c.label}
            />
          ))}
        </div>
      </div>

      <div className="field">
        <label className="label">排便状态</label>
        <div className="seg">
          {STATUSES.map((s) => (
            <button key={s.key} className={s.key === status ? 'active' : ''} onClick={() => setStatus(s.key)}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="label">形状（Bristol 1–7）</label>
        <div className="bristol-row">
          {BRISTOL.map((b) => (
            <button
              key={b.n}
              className={'bristol-btn' + (Number(b.n) === Number(shape) ? ' active' : '')}
              onClick={() => setShape(b.n)}
            >
              <span className="be">{b.emoji}</span>
              {b.n}.{b.label}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="label">时间</label>
        <input className="input" type="datetime-local" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>

      <div className="field">
        <label className="label">备注（可选）</label>
        <textarea
          className="textarea"
          placeholder="今天吃了辣的… / 蹲了十分钟才出来…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={120}
        />
      </div>

      <button className="btn btn-primary btn-block" onClick={submit} disabled={saving}>
        {saving ? '保存中…' : '💩 记一笔'}
      </button>
    </div>
  );
}
