import { colorOf, statusOf, bristolOf, fmtTime } from '../data.js';

const ICON = {
  record: '💩',
  encourage: '💪',
  heart: '💖',
  toilet_paper: '🧻',
  remind: '⏰',
};

const LABEL = { encourage: '鼓励', heart: '爱心', toilet_paper: '送纸巾', remind: '提醒' };

export default function DynamicItem({ item, meId, me, partner }) {
  const nameOf = (uid) => {
    if (uid === meId) return me?.nickname || '我';
    if (partner && uid === partner.id) return partner.nickname;
    return '宝子';
  };

  if (item.kind === 'record') {
    const r = item.payload;
    const who = nameOf(r.user_id);
    const st = statusOf(r.status);
    const b = bristolOf(r.shape);
    const c = colorOf(r.color);
    return (
      <div className="dyn-item">
        <div className="dyn-ico rec">{ICON.record}</div>
        <div className="dyn-text">
          <div>
            <b>{who}</b> 记了一笔 · {st.label} · {b.emoji}
            {b.label}
            <span className="muted">（{c.label}）</span>
          </div>
          {r.note ? <div className="muted">{r.note}</div> : null}
          <div className="dyn-time">{fmtTime(item.created_at)}</div>
        </div>
      </div>
    );
  }

  const it = item.payload;
  const fromMe = it.from_id === meId;
  const fromName = nameOf(it.from_id);
  const toName = nameOf(it.to_id);
  let text;
  if (fromMe) {
    text = (
      <>
        <b>你</b> 给 <b>{toName}</b> {it.type === 'remind' ? '提醒' : LABEL[it.type] || '互动'}：{it.text}
      </>
    );
  } else {
    text = (
      <>
        <b>{fromName}</b> {it.type === 'remind' ? '提醒你' : (LABEL[it.type] || '互动') + '了你'}：{it.text}
      </>
    );
  }

  return (
    <div className="dyn-item">
      <div className={`dyn-ico ${it.type}`}>{ICON[it.type] || '💬'}</div>
      <div className="dyn-text">
        <div>{text}</div>
        <div className="dyn-time">{fmtTime(item.created_at)}</div>
      </div>
    </div>
  );
}
