import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { StoreProvider } from './store.jsx';
import App from './App.jsx';
import './theme.css';

// Capacitor 原生平台初始化（Web 端自动跳过，不影响 PWA）
async function initCapacitor() {
  try {
    const { Capacitor } = await import('@capacitor/core');
    if (!Capacitor.isNativePlatform()) return; // Web/PWA 跳过

    // 状态栏
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Light });
    await StatusBar.setBackgroundColor({ color: '#fff8f0' });

    // 隐藏闪屏
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide();

    // 本地通知权限（定时提醒用）
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.requestPermissions();

    // FCM 推送注册（app 后台/关闭时收搭子互动、定时提醒）
    const { PushNotifications } = await import('@capacitor/push-notifications');
    await PushNotifications.requestPermissions();
    await PushNotifications.register();
    PushNotifications.addListener('registration', async ({ token }) => {
      try {
        const { api } = await import('./api.js');
        await api.saveFcmToken(token);
      } catch {}
    });
    PushNotifications.addListener('pushNotificationReceived', (n) => {
      console.log('[fcm] 前台收到推送:', n.title, n.body);
    });

    console.log('[capacitor] 原生平台初始化完成');
  } catch (e) {
    console.warn('[capacitor] 初始化失败（Web 端可忽略）:', e.message);
  }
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
