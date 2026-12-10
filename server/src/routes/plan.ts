import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/session.ts';
import type { Db } from '../db/index.ts';
import { cleanPlan, renameItems, type PlanItem } from '../dayplan.ts';
import { cleanTopics, renameTopics, type Topic } from '../topics.ts';
import { emptyWeek, goalMoves, goalRenames, weekChange, weekView, type Role, type WeekAction, type WeekState } from '../week.ts';
import { IDEAL, defaultWeek } from '../week-defaults.ts';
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

// ---------- Day plan: what to do from when to when ----------

export function dayPlanRoutes() {
  const r = new Hono<AppEnv>();

  const read = (db: Db, uid: number, date: string): PlanItem[] => {
    const row = db.prepare('SELECT items FROM day_plans WHERE user_id = ? AND date = ?').get(uid, date) as { items: string } | undefined;
    return row ? (JSON.parse(row.items) as PlanItem[]) : [];
  };

  r.get('/', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    return c.json({ date, items: read(db, uid, date) });
  });

  /** Replaces the day's plan. */
  r.put('/', async (c) => {
    const body = await readJson(c, z.object({ date: dateSchema, items: z.array(z.unknown()) }).strict());
    if (!body) return bad(c);
    const items = cleanPlan(body.items);
    if (!Array.isArray(items)) return bad(c, items.error);
    const { db, uid } = ctx(c);
    if (items.length) db.prepare('INSERT INTO day_plans (user_id, date, items) VALUES (?, ?, ?) ON CONFLICT (user_id, date) DO UPDATE SET items = excluded.items').run(uid, body.date, JSON.stringify(items));
    else db.prepare('DELETE FROM day_plans WHERE user_id = ? AND date = ?').run(uid, body.date);
    return c.json({ date: body.date, items });
  });

  return r;
}

// ---------- Topics under each goal ----------

function readTopics(db: Db, uid: number): Topic[] {
  const row = db.prepare('SELECT items FROM topic_lists WHERE user_id = ?').get(uid) as { items: string } | undefined;
  return row ? (JSON.parse(row.items) as Topic[]) : [];
}

function writeTopics(db: Db, uid: number, topics: Topic[]) {
  db.prepare('INSERT INTO topic_lists (user_id, items) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET items = excluded.items').run(uid, JSON.stringify(topics));
}

export function topicRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const { db, uid } = ctx(c);
    return c.json({ topics: readTopics(db, uid) });
  });

  /** Replaces the whole list. */
  r.put('/', async (c) => {
    const body = await readJson(c, z.object({ topics: z.array(z.unknown()) }).strict());
    if (!body) return bad(c);
    const topics = cleanTopics(body.topics);
    if (!Array.isArray(topics)) return bad(c, topics.error);
    const { db, uid } = ctx(c);
    writeTopics(db, uid, topics);
    return c.json({ topics });
  });

  return r;
}

// ---------- Weekly schedule (Activity 10) ----------

type WeekRow = { cats: string | null; plan: string | null; ideal: string | null };

function readState(db: Db, uid: number, role: Role): WeekState {
  const row = db.prepare('SELECT cats, plan, ideal FROM week_config WHERE user_id = ?').get(uid) as WeekRow | undefined;
  if (row) {
    const parse = <T>(text: string | null) => (text === null ? null : (JSON.parse(text) as T));
    return { cats: parse(row.cats), plan: parse(row.plan), ideal: parse(row.ideal) };
  }
  // Saved by an earlier version: a goal per fixed block, and a percentage per goal.
  const planRows = db.prepare('SELECT day, slot, category FROM week_plan WHERE user_id = ?').all(uid) as { day: number; slot: number; category: number }[];
  const idealRows = db.prepare('SELECT category, pct FROM ideal_dist WHERE user_id = ?').all(uid) as { category: number; pct: number }[];
  const state = emptyWeek();
  if (planRows.length) {
    state.plan = defaultWeek(role);
    for (const x of planRows) state.plan[x.day][x.slot].cat = x.category;
  }
  if (idealRows.length) {
    state.ideal = IDEAL[role].slice();
    for (const x of idealRows) state.ideal[x.category] = x.pct;
  }
  return state;
}

function writeState(db: Db, uid: number, s: WeekState) {
  const json = (v: unknown) => (v === null ? null : JSON.stringify(v));
  db.prepare('INSERT INTO week_config (user_id, cats, plan, ideal) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET cats = excluded.cats, plan = excluded.plan, ideal = excluded.ideal')
    .run(uid, json(s.cats), json(s.plan), json(s.ideal));
  // The old tables are no longer read once this row exists.
  db.prepare('DELETE FROM week_plan WHERE user_id = ?').run(uid);
  db.prepare('DELETE FROM ideal_dist WHERE user_id = ?').run(uid);
}

/** Logged hours keep pointing at the same goal after the list changes. */
function moveLoggedGoals(db: Db, uid: number, move: (goal: number) => number) {
  const rows = db.prepare('SELECT date, hour, goal FROM hour_logs WHERE user_id = ? AND goal >= 0').all(uid) as { date: string; hour: number; goal: number }[];
  const update = db.prepare('UPDATE hour_logs SET goal = ? WHERE user_id = ? AND date = ? AND hour = ?');
  for (const r of rows) update.run(move(r.goal), uid, r.date, r.hour);
  db.prepare("DELETE FROM hour_logs WHERE user_id = ? AND goal < 0 AND task = '' AND urgent = '' AND important = '' AND energy = '' AND productivity = ''").run(uid);
}

function renamePlans(db: Db, uid: number, renames: [string, string][]) {
  const rows = db.prepare('SELECT date, items FROM day_plans WHERE user_id = ?').all(uid) as { date: string; items: string }[];
  const update = db.prepare('UPDATE day_plans SET items = ? WHERE user_id = ? AND date = ?');
  for (const r of rows) update.run(JSON.stringify(renameItems(JSON.parse(r.items) as PlanItem[], renames)), uid, r.date);
}

export function weekRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const { db, uid, user } = ctx(c);
    return c.json(weekView(readState(db, uid, user.role), user.role));
  });

  // Every change stores the whole week, so later role switches don't move it.
  const change = (action: WeekAction, route: 'put' | 'post', path: string) =>
    r[route](path, async (c) => {
      const body = action === 'reset' ? {} : await readJson(c, z.record(z.string(), z.unknown()));
      if (!body) return bad(c);
      const { db, uid, user } = ctx(c);
      const before = readState(db, uid, user.role);
      const result = weekChange(before, user.role, action, body);
      if ('error' in result) return bad(c, result.error);
      writeState(db, uid, result);
      const move = goalMoves(before, action, body);
      if (move) moveLoggedGoals(db, uid, move);
      const renames = goalRenames(before, action, body);
      if (renames.length) {
        renamePlans(db, uid, renames);
        writeTopics(db, uid, renameTopics(readTopics(db, uid), renames));
      }
      return c.json(weekView(result, user.role));
    });
  change('day', 'put', '/day');
  change('goals', 'put', '/goals');
  change('ideal', 'put', '/ideal');
  change('reset', 'post', '/reset');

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
