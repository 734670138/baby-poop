import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { StoreProvider } from './store.jsx';
import App from './App.jsx';
import './theme.css';

// Capacitor 原生平台初始化（Web 端自动跳过，不影响 PWA）
async function initCapacitor() {
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return; // Web/PWA 跳过

  // 每个原生能力单独 try/catch，任一失败都不影响首屏
  const safe = async (label, fn) => {
    try {
      await fn();
    } catch (e) {
      console.warn(`[capacitor] ${label} 失败（已忽略）:`, e?.message || e);
    }
  };

  // 状态栏
  await safe('StatusBar', async () => {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setBackgroundColor({ color: '#fff8f0' });
  });

  // 隐藏闪屏
  await safe('SplashScreen', async () => {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();
  });

  // 本地通知权限（定时提醒用，无需 Firebase）
  await safe('LocalNotifications', async () => {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.requestPermissions();
  });

  // 注意：本项目未接入 Firebase / FCM，PushNotifications 在原生层会崩溃，已禁用。
  // 实时双排走 Socket.IO，定时提醒走 LocalNotifications，无需 FCM 推送。

  console.log('[capacitor] 原生平台初始化完成');
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <App />
      </StoreProvider>
    </BrowserRouter>
  </React.StrictMode>
);

// 生产环境注册 Service Worker（PWA 离线壳；APK 内 WebView 无 SW 时静默失败）
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

// Capacitor 初始化（非阻塞，不影响首屏渲染）
initCapacitor();
