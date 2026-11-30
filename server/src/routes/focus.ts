import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/session.ts';
import { bad, ctx, dateSchema, queryDate, readJson } from './util.ts';

/** Activity 4: distraction tracker. type 0–6 and action 0–4 index the app's label lists. */
export function thoughtRoutes() {
  const r = new Hono<AppEnv>();
  const cols = 'id, text, type, action, created_at AS createdAt';

  r.get('/', (c) => {
    const { db, uid } = ctx(c);
    const thoughts = db.prepare(`SELECT ${cols} FROM thoughts WHERE user_id = ? ORDER BY id DESC LIMIT 200`).all(uid);
    const counts = Array(7).fill(0) as number[];
    for (const row of db.prepare('SELECT type, count(*) AS n FROM thoughts WHERE user_id = ? GROUP BY type').all(uid) as { type: number; n: number }[]) counts[row.type] = row.n;
    return c.json({ thoughts, counts });
  });

  r.post('/', async (c) => {
    const body = await readJson(c, z.object({ text: z.string().trim().min(1).max(280), type: z.number().int().min(0).max(6).optional(), action: z.number().int().min(0).max(4).optional() }));
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const info = db.prepare('INSERT INTO thoughts (user_id, text, type, action) VALUES (?, ?, ?, ?)').run(uid, body.text, body.type ?? 2, body.action ?? 4);
    return c.json({ thought: db.prepare(`SELECT ${cols} FROM thoughts WHERE id = ?`).get(info.lastInsertRowid) }, 201);
  });

  r.patch('/:id{[0-9]+}', async (c) => {
    const body = await readJson(c, z.object({ text: z.string().trim().min(1).max(280).optional(), type: z.number().int().min(0).max(6).optional(), action: z.number().int().min(0).max(4).optional() }).strict());
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const id = Number(c.req.param('id'));
    const info = db.prepare('UPDATE thoughts SET text = COALESCE(?, text), type = COALESCE(?, type), action = COALESCE(?, action) WHERE id = ? AND user_id = ?')
      .run(body.text ?? null, body.type ?? null, body.action ?? null, id, uid);
    if (!info.changes) return c.json({ error: 'not_found' }, 404);
    return c.json({ thought: db.prepare(`SELECT ${cols} FROM thoughts WHERE id = ?`).get(id) });
  });

  r.delete('/:id{[0-9]+}', (c) => {
    const { db, uid } = ctx(c);
    const info = db.prepare('DELETE FROM thoughts WHERE id = ? AND user_id = ?').run(Number(c.req.param('id')), uid);
    return info.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404);
  });

  return r;
}

/** Module 4: completed Pomodoro work blocks. */
export function focusRoutes() {
  const r = new Hono<AppEnv>();

  r.post('/sessions', async (c) => {
    const body = await readJson(c, z.object({ date: dateSchema, mode: z.enum(['classic', 'long']), minutes: z.number().int().min(1).max(180) }));
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    db.prepare('INSERT INTO focus_sessions (user_id, date, mode, minutes) VALUES (?, ?, ?, ?)').run(uid, body.date, body.mode, body.minutes);
    return c.json({ ok: true }, 201);
  });

  r.get('/stats', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    const today = db.prepare('SELECT count(*) AS sessions, COALESCE(sum(minutes), 0) AS minutes FROM focus_sessions WHERE user_id = ? AND date = ?').get(uid, date);
    const week = db.prepare(`SELECT count(*) AS sessions, COALESCE(sum(minutes), 0) AS minutes FROM focus_sessions WHERE user_id = ? AND date <= ? AND date > date(?, '-7 days')`).get(uid, date, date);
    return c.json({ today, week });
  });

  return r;
}

/** Small per-user preferences: social media limit (Module 4) and Pomodoro mode. */
export function settingsRoutes() {
  const r = new Hono<AppEnv>();
  const read = (c: Parameters<typeof ctx>[0]) => {
    const { db, uid } = ctx(c);
    const row = db.prepare('SELECT social_limit AS socialLimit, pomodoro_mode AS pomodoroMode FROM settings WHERE user_id = ?').get(uid);
    return row ?? { socialLimit: 45, pomodoroMode: null };
  };

  r.get('/', (c) => c.json({ settings: read(c) }));

  r.patch('/', async (c) => {
    const body = await readJson(c, z.object({ socialLimit: z.number().int().min(0).max(600).optional(), pomodoroMode: z.enum(['classic', 'long']).optional() }).strict());
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    db.prepare(
      `INSERT INTO settings (user_id, social_limit, pomodoro_mode) VALUES (?, COALESCE(?, 45), ?)
       ON CONFLICT (user_id) DO UPDATE SET social_limit = COALESCE(?, social_limit), pomodoro_mode = COALESCE(?, pomodoro_mode)`
    ).run(uid, body.socialLimit ?? null, body.pomodoroMode ?? null, body.socialLimit ?? null, body.pomodoroMode ?? null);
    return c.json({ settings: read(c) });
  });

  return r;
}
