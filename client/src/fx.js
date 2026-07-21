// 宝宝上厕所 · 飘屏动效工具
export function flyEmoji(emoji, x, y, count = 7) {
  const layer = document.createElement('div');
  layer.className = 'fly-layer';
  document.body.appendChild(layer);
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'fly-emoji';
    el.textContent = emoji;
    const dx = (Math.random() - 0.5) * 130;
    el.style.left = x + dx + 'px';
    el.style.top = y - 8 + 'px';
    el.style.animationDelay = i * 0.045 + 's';
    el.style.fontSize = 24 + Math.random() * 16 + 'px';
    layer.appendChild(el);
  }
  setTimeout(() => layer.remove(), 1400);
}
