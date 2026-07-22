// 宝宝上厕所 · Socket.IO 客户端封装
import { io } from 'socket.io-client';
import { getToken, API_BASE } from './api.js';

let socket = null;

export function connectSocket(userId, handlers = {}, token = null) {
  if (socket) disconnectSocket();
  const t = token || getToken();
  socket = io(API_BASE, {
    auth: t ? { token: t } : { userId },
    transports: ['websocket', 'polling'],
    reconnectionDelay: 800,
  });

  socket.on('connect', () => console.log('[socket] connected'));
  socket.on('disconnect', () => console.log('[socket] disconnected'));

  socket.on('partner:online', (d) => handlers.onPartnerOnline?.(d));
  socket.on('record:new', (d) => handlers.onRecordNew?.(d));
  socket.on('interaction:new', (d) => handlers.onInteractionNew?.(d));
  socket.on('partner:paired', (d) => handlers.onPaired?.(d));
  socket.on('partner:unpaired', (d) => handlers.onUnpaired?.(d));
  socket.on('achievements:unlocked', (d) => handlers.onAchievementsUnlocked?.(d));
  socket.on('reminder:fire', (d) => handlers.onReminderFire?.(d));

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
