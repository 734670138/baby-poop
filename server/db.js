// 宝宝上厕所 · 数据库连接层
// 生产：PostgreSQL（从 DATABASE_URL 读取连接配置）
// 开发：无 DATABASE_URL 时自动使用 pg-mem 内存库（无需安装 PostgreSQL 即可 npm run dev 本地验证）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !process.env.DATABASE_URL;

let pool;
let query;
let ping;
let withTransaction;

if (isDev) {
  // ---------- 开发模式：pg-mem 内存库 ----------
  console.log('[db] 开发模式：使用内存数据库 pg-mem（无需 PostgreSQL）');
  const { newDb } = await import('pg-mem');
  const mem = newDb({ autoCreateForeignKeyIndices: true });

  // 加载开发模式建表脚本（pg-mem 兼容方言）
  // 先去掉 -- 注释行（避免首段以注释开头被整体跳过），再按 ; 切分逐条执行
  const ddl = fs.readFileSync(path.join(__dirname, 'schema.dev.sql'), 'utf8');
  const cleaned = ddl
    .split('\n')
    .filter((l) => !l.trim().startsWith('--'))
    .join('\n');
  for (const raw of cleaned.split(';')) {
    const stmt = raw.trim();
    if (!stmt) continue;
    mem.public.query(stmt);
  }

  const pg = mem.adapters.createPg();
  pool = new pg.Pool();

  query = (text, params) => pool.query(text, params);
  ping = async () => {
    const r = await pool.query('SELECT NOW() as now');
    return { ok: true, now: r.rows[0].now, mode: 'pg-mem' };
  };
  withTransaction = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  };
} else {
  // ---------- 生产模式：真实 PostgreSQL ----------
  const pg = (await import('pg')).default;
  // bigint 默认返回字符串；时间戳是毫秒（< 2^53），解析为 number 安全
  pg.types.setTypeParser(20, (v) => (v === null ? null : Number(v)));
  pg.types.setTypeParser(21, (v) => (v === null ? null : Number(v)));
  pg.types.setTypeParser(23, (v) => (v === null ? null : Number(v)));

  const { Pool } = pg;
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });
  pool.on('error', (err) => console.error('[db] 连接池异常:', err.message));

  query = (text, params) => pool.query(text, params);
  ping = async () => {
    try {
      const r = await pool.query('SELECT NOW() as now');
      return { ok: true, now: r.rows[0].now, mode: 'postgres' };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  };
  withTransaction = async (fn) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  };
}

export { pool, query, ping, withTransaction };
