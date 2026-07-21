import { useStore } from '../store.jsx';
import { flyEmoji } from '../fx.js';

export default function PropButton({ prop, onSent }) {
  const { sendInteraction, partner, showToast } = useStore();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const click = (e) => {
    if (!partner) return showToast('先找个搭子才能送哦');
    const text = pick(prop.texts);
    const rect = e.currentTarget.getBoundingClientRect();
    flyEmoji(prop.emoji, rect.left + rect.width / 2, rect.top);
    sendInteraction(prop.key, text, partner.id);
    showToast(`${prop.emoji} 已送达 ${partner.nickname}`);
    onSent?.();
  };

  return (
    <div>
      <button className={`btn-emoji ${prop.cls}`} onClick={click} aria-label={prop.label}>
        {prop.emoji}
      </button>
      <div className="prop-label">{prop.label}</div>
    </div>
  );
}
