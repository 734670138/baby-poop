import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/', ico: '🏠', label: '首页' },
  { to: '/records', ico: '📒', label: '记录' },
  { to: '/partner', ico: '💞', label: '搭子' },
  { to: '/mine', ico: '👤', label: '我的' },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="主导航">
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end={t.to === '/'}
          className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}
        >
          <span className="ico">{t.ico}</span>
          <span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
