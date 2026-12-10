import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/session.ts';
import type { Db } from '../db/index.ts';
import { weekProgress, type DaySource } from '../progress.ts';
import { dayReport, peakIntervals, type HourLog } from '../report.ts';
import { daysToPin, defaultEnds, longestSpan, resetEmpty, setSlotEnd } from '../slots.ts';
import { bad, ctx, dateSchema, queryDate, readJson } from './util.ts';

const COLS = 'hour, task, urgent, important, energy, productivity, goal';

function dayRows(db: Db, uid: number, date: string): HourLog[] {
  return db.prepare(`SELECT ${COLS} FROM hour_logs WHERE user_id = ? AND date = ? ORDER BY hour`).all(uid, date) as unknown as HourLog[];
}

/** Same rule as scheduleOn(): the latest schedule saved on or before the day. */
function dayEnds(db: Db, uid: number, date: string): number[] | undefined {
  const row = db.prepare('SELECT ends FROM slot_times WHERE user_id = ? AND date <= ? ORDER BY date DESC LIMIT 1').get(uid, date) as { ends: string } | undefined;
  return row ? (JSON.parse(row.ends) as number[]) : undefined;
}

function daySource(db: Db, uid: number, date: string): DaySource {
  const one = (sql: string) => db.prepare(sql).get(uid, date) as { n: number; done?: number };
  const tasks = one('SELECT count(*) AS n, COALESCE(sum(done), 0) AS done FROM tasks WHERE user_id = ? AND date = ?');
  return {
    rows: dayRows(db, uid, date),
    ends: dayEnds(db, uid, date),
    tasks: tasks.n,
    tasksDone: tasks.done ?? 0,
    focus: one('SELECT COALESCE(sum(minutes), 0) AS n FROM focus_sessions WHERE user_id = ? AND date = ?').n,
    energy: one('SELECT count(*) AS n FROM energy_checks WHERE user_id = ? AND date = ?').n,
    techniques: one('SELECT count(*) AS n FROM technique_practice WHERE user_id = ? AND date = ?').n
  };
}

const patchSchema = z
  .object({
    date: dateSchema,
    task: z.string().trim().max(120).optional(),
    urgent: z.enum(['', 'Y', 'N']).optional(),
    important: z.enum(['', 'Y', 'N']).optional(),
    energy: z.enum(['', 'High', 'Medium', 'Low']).optional(),
    productivity: z.enum(['', 'Productive', 'Neutral', 'Not Productive']).optional(),
    goal: z.number().int().min(-1).max(19).optional()
  })
  .strict();

const timesSchema = z.union([
  z.object({ date: dateSchema, hour: z.number().int().min(0).max(23), end: z.number().int(), move: z.boolean().optional() }).strict(),
  z.object({ date: dateSchema, reset: z.literal(true) }).strict()
]);

export function logRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    return c.json({ date, hours: dayRows(db, uid, date), ends: dayEnds(db, uid, date) ?? defaultEnds() });
  });

  /** Change when a slot ends, or reset the empty slots to one hour. Filled slots keep their times. */
  r.put('/times', async (c) => {
    const body = await readJson(c, timesSchema);
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const current = dayEnds(db, uid, body.date);
    const filled = dayRows(db, uid, body.date).map((x) => x.hour);
    let ends: number[];
    if ('hour' in body) {
      const result = setSlotEnd(current, body.hour, body.end, filled, body.move);
      if ('error' in result) return bad(c, result.error);
      ends = result.ends;
    } else {
      ends = resetEmpty(current, filled);
    }
    const own = (db.prepare('SELECT date FROM slot_times WHERE user_id = ?').all(uid) as { date: string }[]).map((x) => x.date);
    const logged = (db.prepare('SELECT DISTINCT date FROM hour_logs WHERE user_id = ?').all(uid) as { date: string }[]).map((x) => x.date);
    const pinned = daysToPin(own, logged, body.date).map((d) => [d, dayEnds(db, uid, d) ?? defaultEnds()] as const);
    const store = db.prepare('INSERT INTO slot_times (user_id, date, ends) VALUES (?, ?, ?) ON CONFLICT (user_id, date) DO UPDATE SET ends = excluded.ends');
    for (const [d, kept] of [...pinned, [body.date, ends] as const]) store.run(uid, d, JSON.stringify(kept));
    return c.json({ ends });
  });

  /** Merge-update one hour. A row that ends up completely empty is removed. */
  r.put('/:hour{[0-9]+}', async (c) => {
    const hour = Number(c.req.param('hour'));
    const body = await readJson(c, patchSchema);
    if (!body || hour > 23) return bad(c);
    const { db, uid } = ctx(c);
    const cur = (db.prepare(`SELECT ${COLS} FROM hour_logs WHERE user_id = ? AND date = ? AND hour = ?`).get(uid, body.date, hour) as unknown as HourLog | undefined) ?? {
      hour, task: '', urgent: '', important: '', energy: '', productivity: '', goal: -1
    };
    const { date, ...patch } = body;
    const next: HourLog = { ...cur, ...patch, hour };
    if (!next.task && !next.urgent && !next.important && !next.energy && !next.productivity && (next.goal ?? -1) < 0) {
      db.prepare('DELETE FROM hour_logs WHERE user_id = ? AND date = ? AND hour = ?').run(uid, date, hour);
      return c.json({ hour: null });
    }
    db.prepare(
      `INSERT INTO hour_logs (user_id, date, hour, task, urgent, important, energy, productivity, goal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, date, hour) DO UPDATE SET task = excluded.task, urgent = excluded.urgent, important = excluded.important,
         energy = excluded.energy, productivity = excluded.productivity, goal = excluded.goal`
    ).run(uid, date, hour, next.task, next.urgent, next.important, next.energy, next.productivity, next.goal ?? -1);
    return c.json({ hour: next });
  });

  return r;
}

export function reportRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    return c.json({ date, report: dayReport(dayRows(db, uid, date), dayEnds(db, uid, date)) });
  });

  /** Monday-to-Sunday progress for the week holding `date`, counted up to that day. */
  r.get('/week', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    return c.json(weekProgress(date, (d) => daySource(db, uid, d)));
  });

  /** Best time over the last N days (default 7) ending at `date`: the longest stretch that
   *  was High energy + Productive on at least one of those days. */
  r.get('/best', (c) => {
    const date = queryDate(c);
    const days = Math.min(Math.max(Number(c.req.query('days') ?? 7) || 7, 1), 60);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    const dates = db
      .prepare('SELECT DISTINCT date FROM hour_logs WHERE user_id = ? AND date <= ? AND date > date(?, ?)')
      .all(uid, date, date, `-${days} days`) as { date: string }[];
    const peaks = dates.flatMap((d) => peakIntervals(dayRows(db, uid, d.date), dayEnds(db, uid, d.date)));
    return c.json({ days, best: longestSpan(peaks) });
  });

  return r;
}
