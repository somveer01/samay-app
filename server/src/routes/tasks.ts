import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/session.ts';
import { bad, ctx, dateSchema, queryDate, readJson } from './util.ts';

/** Module 5, Rule of 3: no more than three big tasks a day. */
export const MAX_TASKS_PER_DAY = 3;

interface TaskRow { id: number; date: string; name: string; urgent: number; important: number; done: number }
const toTask = (r: TaskRow) => ({ id: r.id, date: r.date, name: r.name, urgent: !!r.urgent, important: !!r.important, done: !!r.done });

const name = z.string().trim().min(1).max(120);

export function taskRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => {
    const date = queryDate(c);
    if (!date) return bad(c, 'invalid_date');
    const { db, uid } = ctx(c);
    const rows = db.prepare('SELECT id, date, name, urgent, important, done FROM tasks WHERE user_id = ? AND date = ? ORDER BY id').all(uid, date) as unknown as TaskRow[];
    return c.json({ tasks: rows.map(toTask) });
  });

  r.post('/', async (c) => {
    const body = await readJson(c, z.object({ date: dateSchema, name, urgent: z.boolean(), important: z.boolean() }));
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const { n } = db.prepare('SELECT count(*) AS n FROM tasks WHERE user_id = ? AND date = ?').get(uid, body.date) as { n: number };
    if (n >= MAX_TASKS_PER_DAY) return c.json({ error: 'rule_of_3' }, 400);
    const info = db.prepare('INSERT INTO tasks (user_id, date, name, urgent, important) VALUES (?, ?, ?, ?, ?)').run(uid, body.date, body.name, +body.urgent, +body.important);
    const row = db.prepare('SELECT id, date, name, urgent, important, done FROM tasks WHERE id = ?').get(info.lastInsertRowid) as unknown as TaskRow;
    return c.json({ task: toTask(row) }, 201);
  });

  r.patch('/:id{[0-9]+}', async (c) => {
    const body = await readJson(c, z.object({ name: name.optional(), urgent: z.boolean().optional(), important: z.boolean().optional(), done: z.boolean().optional() }).strict());
    if (!body) return bad(c);
    const { db, uid } = ctx(c);
    const id = Number(c.req.param('id'));
    const b = (v: boolean | undefined) => (v === undefined ? null : +v);
    const info = db.prepare(
      `UPDATE tasks SET name = COALESCE(?, name), urgent = COALESCE(?, urgent), important = COALESCE(?, important), done = COALESCE(?, done)
       WHERE id = ? AND user_id = ?`
    ).run(body.name ?? null, b(body.urgent), b(body.important), b(body.done), id, uid);
    if (!info.changes) return c.json({ error: 'not_found' }, 404);
    const row = db.prepare('SELECT id, date, name, urgent, important, done FROM tasks WHERE id = ?').get(id) as unknown as TaskRow;
    return c.json({ task: toTask(row) });
  });

  r.delete('/:id{[0-9]+}', (c) => {
    const { db, uid } = ctx(c);
    const info = db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(Number(c.req.param('id')), uid);
    return info.changes ? c.json({ ok: true }) : c.json({ error: 'not_found' }, 404);
  });

  return r;
}
