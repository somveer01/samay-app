import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/session.ts';
import type { Db } from '../db/index.ts';
import { dayReport, longestRun, type HourLog } from '../report.ts';
import { bad, ctx, dateSchema, queryDate, readJson } from './util.ts';

const COLS = 'hour, task, urgent, important, energy, productivity';

function dayRows(db: Db, uid: number, date: string): HourLog[] {
  return db.prepare(`SELECT ${COLS} FROM hour_logs WHERE user_id = ? AND date = ? ORDER BY hour`).all(uid, date) as unknown as HourLog[];
}

const patchSchema = z
  .object({
    date: dateSchema,
    task: z.string().trim().max(120).optional(),
    urgent: z.enum(['', 'Y', 'N']).optional(),
    important: z.enum(['', 'Y', 'N']).optional(),
    energy: z.enum(['', 'High', 'Medium', 'Low']).optional(),
    productivity: z.enum(['', 'Productive', 'Neutral', 'Not Productive']).optional()
  })
  .strict();

export function logRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    return c.json({ date, hours: dayRows(db, uid, date) });
  });

  /** Merge-update one hour. A row that ends up completely empty is removed. */
  r.put('/:hour{[0-9]+}', async (c) => {
    const hour = Number(c.req.param('hour'));
    const body = await readJson(c, patchSchema);
    if (!body || hour > 23) return bad(c);
    const { db, uid } = ctx(c);
    const cur = (db.prepare(`SELECT ${COLS} FROM hour_logs WHERE user_id = ? AND date = ? AND hour = ?`).get(uid, body.date, hour) as unknown as HourLog | undefined) ?? {
      hour, task: '', urgent: '', important: '', energy: '', productivity: ''
    };
    const { date, ...patch } = body;
    const next: HourLog = { ...cur, ...patch, hour };
    if (!next.task && !next.urgent && !next.important && !next.energy && !next.productivity) {
      db.prepare('DELETE FROM hour_logs WHERE user_id = ? AND date = ? AND hour = ?').run(uid, date, hour);
      return c.json({ hour: null });
    }
    db.prepare(
      `INSERT INTO hour_logs (user_id, date, hour, task, urgent, important, energy, productivity) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id, date, hour) DO UPDATE SET task = excluded.task, urgent = excluded.urgent, important = excluded.important,
         energy = excluded.energy, productivity = excluded.productivity`
    ).run(uid, date, hour, next.task, next.urgent, next.important, next.energy, next.productivity);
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
    return c.json({ date, report: dayReport(dayRows(db, uid, date)) });
  });

  /** Best hours over the last N days (default 7) ending at `date`: the longest run of
   *  hours that were High energy + Productive on at least one of those days. */
  r.get('/best', (c) => {
    const date = queryDate(c);
    const days = Math.min(Math.max(Number(c.req.query('days') ?? 7) || 7, 1), 60);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    const rows = db
      .prepare(
        `SELECT hour, count(*) AS n FROM hour_logs
         WHERE user_id = ? AND date <= ? AND date > date(?, ?) AND energy = 'High' AND productivity = 'Productive'
         GROUP BY hour`
      )
      .all(uid, date, date, `-${days} days`) as { hour: number; n: number }[];
    return c.json({ days, best: longestRun(rows.map((x) => x.hour)), hours: rows });
  });

  return r;
}
