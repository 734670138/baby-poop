import Avatar from './Avatar.jsx';
import { colorOf, statusOf, bristolOf, fmtTime } from '../data.js';

export default function RecordCard({ record, meId, me, partner }) {
  const isMe = record.user_id === meId;
  const who = isMe ? me?.nickname || '我' : partner?.nickname || '搭子';
  const avatarEmoji = isMe ? me?.avatar_emoji || '💩' : partner?.avatar_emoji || '💩';
  const c = colorOf(record.color);
  const st = statusOf(record.status);
  const b = bristolOf(record.shape);

  return (
    <div className="card rec-card">
      <Avatar emoji={avatarEmoji} />
      <div className="rec-meta">
        <div className="rec-top">
          <span className="rec-name">
            {who}
            {isMe ? '（我）' : ''}
          </span>
          <span className={`badge ${st.tone}`}>{st.label}</span>
          <span className="rec-time">{fmtTime(record.created_at)}</span>
        </div>
        <div className="rec-body">
          <span className="color-dot" style={{ background: c.color }} title={c.label}></span>
          <span className="muted" style={{ fontSize: 12 }}>
            {c.label}
          </span>
          <span className="bristol-chip">
            {b.emoji} {b.label}
          </span>
        </div>
        {record.note ? <div className="note">{record.note}</div> : null}
      </div>
    </div>
  );
}
