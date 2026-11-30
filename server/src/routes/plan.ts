import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/session.ts';
import type { Db } from '../db/index.ts';
import { bad, ctx, dateSchema, queryDate, readJson } from './util.ts';

// ---------- SMART goals (Activities 3 and 10) ----------

const goalFields = { main: z.string().max(500), s: z.string().max(1000), m: z.string().max(1000), a: z.string().max(1000), r: z.string().max(1000), t: z.string().max(1000) };
type Goal = { main: string; s: string; m: string; a: string; r: string; t: string };

export function goalRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const { db, uid } = ctx(c);
    const rows = db.prepare('SELECT kind, main, s, m, a, r, t, updated_at AS updatedAt FROM goals WHERE user_id = ?').all(uid) as unknown as (Goal & { kind: string })[];
    const pick = (k: string) => rows.find((x) => x.kind === k) ?? null;
    return c.json({ goals: { primary: pick('primary'), balance: pick('balance') } });
  });

  r.put('/:kind{primary|balance}', async (c) => {
    const body = await readJson(c, z.object(goalFields).partial().strict());
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const kind = c.req.param('kind');
    const cur = (db.prepare('SELECT main, s, m, a, r, t FROM goals WHERE user_id = ? AND kind = ?').get(uid, kind) as unknown as Goal | undefined) ?? { main: '', s: '', m: '', a: '', r: '', t: '' };
    const g = { ...cur, ...body };
    db.prepare(
      `INSERT INTO goals (user_id, kind, main, s, m, a, r, t, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT (user_id, kind) DO UPDATE SET main = excluded.main, s = excluded.s, m = excluded.m, a = excluded.a,
         r = excluded.r, t = excluded.t, updated_at = excluded.updated_at`
    ).run(uid, kind, g.main, g.s, g.m, g.a, g.r, g.t);
    return c.json({ goal: g });
  });

  return r;
}

// ---------- Weekly schedule (Activity 10) ----------

/** 8 time blocks per day; categories index the role's 9-item list (7 = sleep). */
const WEEKDAY = { student: [7, 0, 2, 3, 4, 5, 6, 7], pro: [7, 0, 2, 3, 2, 5, 6, 7] };
const WEEKEND = [7, 0, 1, 4, 6, 5, 6, 7];
const IDEAL = { student: [5, 5, 30, 10, 10, 5, 5, 30, 0], pro: [5, 5, 30, 10, 5, 5, 10, 30, 0] };

export const defaultPlan = (role: 'student' | 'pro') => Array.from({ length: 7 }, (_, d) => (d < 5 ? WEEKDAY[role] : WEEKEND).slice());

function readWeek(db: Db, uid: number, role: 'student' | 'pro') {
  const planRows = db.prepare('SELECT day, slot, category FROM week_plan WHERE user_id = ?').all(uid) as { day: number; slot: number; category: number }[];
  const idealRows = db.prepare('SELECT category, pct FROM ideal_dist WHERE user_id = ?').all(uid) as { category: number; pct: number }[];
  const plan = defaultPlan(role);
  for (const x of planRows) plan[x.day][x.slot] = x.category;
  const ideal = IDEAL[role].slice();
  for (const x of idealRows) ideal[x.category] = x.pct;
  return { plan, ideal, customized: { plan: planRows.length > 0, ideal: idealRows.length > 0 } };
}

export function weekRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const { db, uid, user } = ctx(c);
    return c.json(readWeek(db, uid, user.role));
  });

  // The first edit stores the whole current week, so later role switches don't move it.
  r.put('/plan', async (c) => {
    const body = await readJson(c, z.object({ day: z.number().int().min(0).max(6), slot: z.number().int().min(0).max(7), category: z.number().int().min(0).max(8) }));
    if (!body) return bad(c);
    const { db, uid, user } = ctx(c);
    const { plan } = readWeek(db, uid, user.role);
    plan[body.day][body.slot] = body.category;
    const ins = db.prepare('INSERT INTO week_plan (user_id, day, slot, category) VALUES (?, ?, ?, ?) ON CONFLICT (user_id, day, slot) DO UPDATE SET category = excluded.category');
    db.exec('BEGIN');
    plan.forEach((slots, d) => slots.forEach((cat, s) => ins.run(uid, d, s, cat)));
    db.exec('COMMIT');
    return c.json(readWeek(db, uid, user.role));
  });

  r.put('/ideal', async (c) => {
    const body = await readJson(c, z.object({ category: z.number().int().min(0).max(8), pct: z.number().int().min(0).max(100) }));
    if (!body) return bad(c);
    const { db, uid, user } = ctx(c);
    const { ideal } = readWeek(db, uid, user.role);
    ideal[body.category] = body.pct;
    const ins = db.prepare('INSERT INTO ideal_dist (user_id, category, pct) VALUES (?, ?, ?) ON CONFLICT (user_id, category) DO UPDATE SET pct = excluded.pct');
    db.exec('BEGIN');
    ideal.forEach((pct, cat) => ins.run(uid, cat, pct));
    db.exec('COMMIT');
    return c.json(readWeek(db, uid, user.role));
  });

  r.post('/reset', (c) => {
    const { db, uid, user } = ctx(c);
    db.prepare('DELETE FROM week_plan WHERE user_id = ?').run(uid);
    db.prepare('DELETE FROM ideal_dist WHERE user_id = ?').run(uid);
    return c.json(readWeek(db, uid, user.role));
  });

  return r;
}

// ---------- Checks: procrastination quiz (Activity 5), energy (Module 2), lessons, techniques ----------

export function checkRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/quiz', (c) => {
    const { db, uid } = ctx(c);
    const rows = db.prepare('SELECT question, answer FROM quiz_answers WHERE user_id = ?').all(uid) as { question: number; answer: string }[];
    return c.json({ answers: Object.fromEntries(rows.map((x) => [x.question, x.answer])) });
  });

  r.put('/quiz/:q{[0-4]}', async (c) => {
    const body = await readJson(c, z.object({ answer: z.enum(['Y', 'N']).nullable() }));
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const q = Number(c.req.param('q'));
    if (body.answer === null) db.prepare('DELETE FROM quiz_answers WHERE user_id = ? AND question = ?').run(uid, q);
    else db.prepare(`INSERT INTO quiz_answers (user_id, question, answer) VALUES (?, ?, ?) ON CONFLICT (user_id, question) DO UPDATE SET answer = excluded.answer, updated_at = datetime('now')`).run(uid, q, body.answer);
    return c.json({ ok: true });
  });

  r.get('/energy', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    const items = (db.prepare('SELECT item FROM energy_checks WHERE user_id = ? AND date = ?').all(uid, date) as { item: string }[]).map((x) => x.item);
    // Daily totals for the last 7 days, for a small trend.
    const trend = db.prepare(`SELECT date, count(*) AS n FROM energy_checks WHERE user_id = ? AND date <= ? AND date > date(?, '-7 days') GROUP BY date ORDER BY date`).all(uid, date, date);
    return c.json({ items, trend });
  });

  r.put('/energy', async (c) => {
    const body = await readJson(c, z.object({ date: dateSchema, item: z.string().regex(/^[0-3]-[0-2]$/), on: z.boolean() }));
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    if (body.on) db.prepare('INSERT OR IGNORE INTO energy_checks (user_id, date, item) VALUES (?, ?, ?)').run(uid, body.date, body.item);
    else db.prepare('DELETE FROM energy_checks WHERE user_id = ? AND date = ? AND item = ?').run(uid, body.date, body.item);
    return c.json({ ok: true });
  });

  r.get('/lessons', (c) => {
    const { db, uid } = ctx(c);
    return c.json({ read: (db.prepare('SELECT module FROM lesson_progress WHERE user_id = ? ORDER BY module').all(uid) as { module: number }[]).map((x) => x.module) });
  });

  r.put('/lessons/:m{[0-4]}', async (c) => {
    const body = await readJson(c, z.object({ read: z.boolean() }));
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const m = Number(c.req.param('m'));
    if (body.read) db.prepare('INSERT OR IGNORE INTO lesson_progress (user_id, module) VALUES (?, ?)').run(uid, m);
    else db.prepare('DELETE FROM lesson_progress WHERE user_id = ? AND module = ?').run(uid, m);
    return c.json({ ok: true });
  });

  r.get('/techniques', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    const done = (db.prepare('SELECT technique FROM technique_practice WHERE user_id = ? AND date = ?').all(uid, date) as { technique: number }[]).map((x) => x.technique);
    const streak = db.prepare(`SELECT count(DISTINCT date) AS days FROM technique_practice WHERE user_id = ? AND date <= ? AND date > date(?, '-7 days')`).get(uid, date, date) as { days: number };
    return c.json({ done, daysThisWeek: streak.days });
  });

  r.put('/techniques', async (c) => {
    const body = await readJson(c, z.object({ date: dateSchema, technique: z.number().int().min(0).max(8), on: z.boolean() }));
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    if (body.on) db.prepare('INSERT OR IGNORE INTO technique_practice (user_id, date, technique) VALUES (?, ?, ?)').run(uid, body.date, body.technique);
    else db.prepare('DELETE FROM technique_practice WHERE user_id = ? AND date = ? AND technique = ?').run(uid, body.date, body.technique);
    return c.json({ ok: true });
  });

  return r;
}
