import { createHash, randomBytes } from 'node:crypto';
import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Db } from '../db/index.ts';

export const COOKIE = 'samay_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export interface User {
  id: number;
  email: string;
  name: string;
  role: 'student' | 'pro';
  lang: 'hi' | 'en';
  onboarded: boolean;
}

export type AppEnv = { Variables: { user: User; db: Db } };

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

interface UserRow {
  id: number;
  email: string;
  name: string;
  role: 'student' | 'pro';
  lang: 'hi' | 'en';
  onboarded: number;
}

export const toUser = (r: UserRow): User => ({ id: r.id, email: r.email, name: r.name, role: r.role, lang: r.lang, onboarded: !!r.onboarded });

export function getUser(db: Db, id: number): User {
  return toUser(db.prepare('SELECT id, email, name, role, lang, onboarded FROM users WHERE id = ?').get(id) as unknown as UserRow);
}

export function startSession(c: Context, db: Db, userId: number) {
  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha(token), userId, Date.now() + SESSION_MS);
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: new URL(c.req.url).protocol === 'https:',
    path: '/',
    maxAge: SESSION_MS / 1000
  });
}

export function endSession(c: Context, db: Db) {
  const token = getCookie(c, COOKIE);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token));
  deleteCookie(c, COOKIE, { path: '/' });
}

export function requireUser(db: Db): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const token = getCookie(c, COOKIE);
    if (!token) return c.json({ error: 'unauthorized' }, 401);
    const row = db
      .prepare(
        `SELECT u.id, u.email, u.name, u.role, u.lang, u.onboarded, s.expires_at
         FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`
      )
      .get(sha(token)) as (UserRow & { expires_at: number }) | undefined;
    if (!row || row.expires_at < Date.now()) {
      if (row) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token));
      deleteCookie(c, COOKIE, { path: '/' });
      return c.json({ error: 'unauthorized' }, 401);
    }
    c.set('user', toUser(row));
    c.set('db', db);
    await next();
  };
}
