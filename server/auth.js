// 宝宝上厕所 · 鉴权层（JWT + bcrypt）
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { getAccountById, getPrimaryUserByAccount } from './store.js';

const JWT_SECRET = process.env.JWT_SECRET || 'babypoop-dev-secret-change-me';
const JWT_EXPIRES_IN = '7d';
const BCRYPT_ROUNDS = 10;

// ---------- 密码哈希 ----------
export function hashPassword(plain) {
  return bcrypt.hashSync(plain, BCRYPT_ROUNDS);
}
export function comparePassword(plain, hash) {
  return bcrypt.compareSync(plain, hash);
}

// ---------- JWT ----------
export function signToken(accountId) {
  return jwt.sign({ sub: accountId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}
export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

// ---------- Express 鉴权中间件 ----------
// 从 Authorization: Bearer <token> 解析，挂 req.account（账号）与 req.userId（主 user）
// 失败返回 401
export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ ok: false, error: '未登录' });

  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ ok: false, error: '登录已过期，请重新登录' });

  const account = await getAccountById(payload.sub);
  if (!account) return res.status(401).json({ ok: false, error: '账号不存在' });

  req.account = account;
  // 取账号的主 user（搭子关系挂在主 user 上）
  const primaryUser = await getPrimaryUserByAccount(account.id);
  req.userId = primaryUser?.id || null;
  next();
}

// 可选鉴权：有 token 就解析，无 token 也放行（用于兼容旧设备用户走 userId 参数）
export async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const account = await getAccountById(payload.sub);
      if (account) {
        req.account = account;
        const primaryUser = await getPrimaryUserByAccount(account.id);
        if (primaryUser) req.userId = primaryUser.id;
      }
    }
  }
  next();
}

// ---------- Socket.IO 鉴权 ----------
// 用作 io.use() 中间件：校验 handshake.auth.token，失败拒绝连接
export async function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  // 兼容：老设备无 token，用 userId 直连（过渡期）
  const userId = socket.handshake.auth?.userId || socket.handshake.query?.userId;
  if (!token && !userId) {
    return next(new Error('未鉴权'));
  }
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const account = await getAccountById(payload.sub);
      if (account) {
        const primaryUser = await getPrimaryUserByAccount(account.id);
        if (primaryUser) {
          socket.userId = primaryUser.id;
          socket.accountId = account.id;
          return next();
        }
      }
    }
  }
  // 兼容旧设备 userId
  if (userId) {
    socket.userId = userId;
    return next();
  }
  next(new Error('登录已过期'));
}
