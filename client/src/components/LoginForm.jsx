import { useState } from 'react';
import { useStore } from '../store.jsx';

export default function LoginForm() {
  const { login, register, showToast } = useStore();
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) return showToast('用户名和密码必填');
    if (username.trim().length < 3) return showToast('用户名至少 3 位');
    if (password.length < 6) return showToast('密码至少 6 位');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(username.trim(), password);
        showToast('登录成功，欢迎回来！');
      } else {
        await register(username.trim(), password);
        showToast('注册成功，数据已备份！');
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card center" style={{ padding: 20 }}>
      <div style={{ fontSize: 40, marginBottom: 8 }}>🔐</div>
      <h3>{mode === 'login' ? '登录账号' : '注册账号'}</h3>
      <p className="muted" style={{ marginBottom: 16, fontSize: 13 }}>
        {mode === 'login' ? '换设备登录，搭子关系不丢' : '备份数据，换设备也能找回'}
      </p>
      <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
        <input
          className="input"
          placeholder="用户名（3-32 位）"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          maxLength={32}
          autoFocus
        />
        <input
          className="input"
          type="password"
          placeholder="密码（至少 6 位）"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button className="btn btn-primary btn-block" disabled={loading}>
          {loading ? '处理中...' : mode === 'login' ? '登录' : '注册'}
        </button>
      </form>
      <button
        type="button"
        style={{ marginTop: 12, background: 'none', border: 'none', color: '#6c5ce7', fontSize: 13, cursor: 'pointer' }}
        onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
      >
        {mode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
      </button>
    </div>
  );
}
