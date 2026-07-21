// 宝宝上厕所 · 全局状态（React Context）
import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { api, getToken, setToken } from './api.js';
import { connectSocket, disconnectSocket } from './socket.js';
import { interactionToast } from './data.js';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

const LS_USER = 'baby-poop:userId';

function newId() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'u-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function StoreProvider({ children }) {
  const [userId, setUserId] = useState(() => localStorage.getItem(LS_USER) || null);
  const [account, setAccount] = useState(null);
  const [me, setMe] = useState(null);
  const [partner, setPartner] = useState(null);
  const [partnerOnline, setPartnerOnline] = useState(false);
  const [stats, setStats] = useState({ total: 0, weekCount: 0, streak: 0 });
  const [records, setRecords] = useState([]);
  const [dynamics, setDynamics] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((msg) => {
    setToast({ msg, id: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1900);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getToken();
    if (token) {
      try {
        const data = await api.authMe();
        setAccount(data.account);
        setMe(data.user);
        setPartner(data.partner);
        setPartnerOnline(data.partnerOnline);
        setStats(data.stats);
        if (data.user) {
          localStorage.setItem(LS_USER, data.user.id);
          setUserId(data.user.id);
        }
        return;
      } catch (e) {
        setToken(null);
      }
    }
    if (!userId) return;
    try {
      const data = await api.me(userId);
      setMe(data.user);
      setPartner(data.partner);
      setPartnerOnline(data.partnerOnline);
      setStats(data.stats);
    } catch (e) {
      showToast(e.message);
    }
  }, [userId, showToast]);

  const reloadAll = useCallback(async () => {
    const token = getToken();
    if (token) {
      try {
        const meData = await api.authMe();
        setAccount(meData.account);
        setMe(meData.user);
        setPartner(meData.partner);
        setPartnerOnline(meData.partnerOnline);
        setStats(meData.stats);
        const uid = meData.user?.id || userId;
        if (meData.user) {
          localStorage.setItem(LS_USER, meData.user.id);
          setUserId(meData.user.id);
        }
        const [recData, dynData, achData] = await Promise.all([
          uid ? api.records(uid, 'mixed') : Promise.resolve({ records: [] }),
          uid ? api.dynamics(uid, 'all') : Promise.resolve({ dynamics: [] }),
          uid ? api.achievements(uid).catch(() => ({ achievements: [] })) : Promise.resolve({ achievements: [] }),
        ]);
        setRecords(recData.records || []);
        setDynamics(dynData.dynamics || []);
        setAchievements(achData.achievements || []);
        return;
      } catch (e) {
        setToken(null);
      }
    }
    if (!userId) return;
    const [meData, recData, dynData, achData] = await Promise.all([
      api.me(userId),
      api.records(userId, 'mixed'),
      api.dynamics(userId, 'all'),
      api.achievements(userId).catch(() => ({ achievements: [] })),
    ]);
    setMe(meData.user);
    setPartner(meData.partner);
    setPartnerOnline(meData.partnerOnline);
    setStats(meData.stats);
    setRecords(recData.records);
    setDynamics(dynData.dynamics);
    setAchievements(achData.achievements || []);
  }, [userId]);

  const ensureUser = useCallback(
    async (nickname = '神秘宝子', avatar_emoji = '💩') => {
      const token = getToken();
      if (token) {
        await reloadAll();
        return userId;
      }
      let id = localStorage.getItem(LS_USER);
      if (!id) {
        id = newId();
        localStorage.setItem(LS_USER, id);
        setUserId(id);
      }
      try {
        await api.register(id, nickname, avatar_emoji, 'web');
        await reloadAll();
      } catch (e) {
        showToast(e.message);
      }
      return id;
    },
    [reloadAll, showToast, userId]
  );

  // 账号登录
  const login = useCallback(async (username, password) => {
    const data = await api.authLogin(username, password);
    setToken(data.token);
    setAccount(data.account);
    setMe(data.user);
    if (data.user) {
      localStorage.setItem(LS_USER, data.user.id);
      setUserId(data.user.id);
    }
    await reloadAll();
    return data;
  }, [reloadAll]);

  // 账号注册（可带老 userId 迁移数据）
  const register = useCallback(async (username, password) => {
    const oldUserId = localStorage.getItem(LS_USER) || undefined;
    const data = await api.authRegister(username, password, 'web', oldUserId);
    setToken(data.token);
    setAccount(data.account);
    setMe(data.user);
    if (data.user) {
      localStorage.setItem(LS_USER, data.user.id);
      setUserId(data.user.id);
    }
    await reloadAll();
    return data;
  }, [reloadAll]);

  const logout = useCallback(() => {
    setToken(null);
    setAccount(null);
    setMe(null);
    setPartner(null);
    setAchievements([]);
    localStorage.removeItem(LS_USER);
    setUserId(null);
  }, []);

  // 首次进入：确保有用户身份
  useEffect(() => {
    ensureUser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Socket 实时同步
  useEffect(() => {
    if (!userId) return;
    const s = connectSocket(userId, {
      onPartnerOnline: (d) => setPartnerOnline(!!d.online),
      onRecordNew: (d) => {
        setRecords((prev) =>
          prev.some((r) => r.id === d.record.id)
            ? prev
            : [d.record, ...prev].sort((a, b) => b.created_at - a.created_at)
        );
        setDynamics((prev) =>
          prev.some((x) => x.id === d.record.id)
            ? prev
            : [
                { kind: 'record', id: d.record.id, user_id: d.record.user_id, created_at: d.record.created_at, payload: d.record },
                ...prev,
              ]
        );
      },
      onInteractionNew: (d) => {
        const it = d.interaction;
        const name = d.from === userId ? me?.nickname : partner?.nickname;
        it.from_name = name || '搭子';
        setDynamics((prev) =>
          prev.some((x) => x.id === it.id)
            ? prev
            : [
                { kind: 'interaction', id: it.id, user_id: it.from_id, created_at: it.created_at, payload: it },
                ...prev,
              ]
        );
        if (d.from !== userId) showToast(interactionToast(it));
      },
      onPaired: () => reloadAll(),
      onUnpaired: () => reloadAll(),
      onAchievementsUnlocked: (d) => {
        if (d.achievements?.length) {
          setAchievements((prev) => [
            ...d.achievements,
            ...prev.filter((a) => !d.achievements.find((n) => n.code === a.code)),
          ]);
          showToast(`🎉 解锁成就：${d.achievements.map((a) => a.name).join('、')}`);
        }
      },
      onReminderFire: (d) => {
        showToast(`⏰ ${d.interaction?.text || '该拉屎啦，别憋着！'}`);
      },
    });
    return () => disconnectSocket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // 加载个人资料（userId 就绪后）
  useEffect(() => {
    if (userId) reloadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const createPairing = useCallback(async () => {
    const data = await api.createPairing(userId);
    return data.code;
  }, [userId]);

  const joinPairing = useCallback(
    async (code) => {
      const data = await api.joinPairing(userId, code);
      await reloadAll();
      return data.partner;
    },
    [userId, reloadAll]
  );

  const unpair = useCallback(async () => {
    await api.unpair(userId);
    await reloadAll();
  }, [userId, reloadAll]);

  const addRecord = useCallback(
    async (payload) => {
      const data = await api.addRecord(userId, payload);
      setRecords((prev) => [data.record, ...prev].sort((a, b) => b.created_at - a.created_at));
      setDynamics((prev) =>
        prev.some((x) => x.id === data.record.id)
          ? prev
          : [
              { kind: 'record', id: data.record.id, user_id: data.record.user_id, created_at: data.record.created_at, payload: data.record },
              ...prev,
            ]
      );
      try {
        const md = await (getToken() ? api.authMe() : api.me(userId));
        setStats(md.stats);
      } catch {}
      return data.record;
    },
    [userId]
  );

  const sendInteraction = useCallback(
    async (type, text, toId) => {
      const data = await api.sendInteraction(userId, toId, type, text);
      const it = data.interaction;
      it.from_name = me?.nickname || '我';
      setDynamics((prev) =>
        prev.some((x) => x.id === it.id)
          ? prev
          : [
              { kind: 'interaction', id: it.id, user_id: it.from_id, created_at: it.created_at, payload: it },
              ...prev,
            ]
      );
      return data.interaction;
    },
    [userId, me]
  );

  const addReminder = useCallback(
    async (targetId, message, extra = {}) => {
      const data = await api.addReminder(userId, targetId, null, message, extra);
      return data.reminder;
    },
    [userId]
  );

  const value = {
    userId,
    account,
    me,
    partner,
    partnerOnline,
    stats,
    records,
    dynamics,
    achievements,
    toast,
    showToast,
    ensureUser,
    refreshMe,
    reloadAll,
    login,
    register,
    logout,
    createPairing,
    joinPairing,
    unpair,
    addRecord,
    sendInteraction,
    addReminder,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
