import { Hono } from 'hono';
import { z } from 'zod';
import { getUser, type AppEnv } from '../auth/session.ts';

const patchSchema = z
  .object({
    name: z.string().trim().max(60).optional(),
    role: z.enum(['student', 'pro']).optional(),
    lang: z.enum(['hi', 'en']).optional(),
    onboarded: z.literal(true).optional()
  })
  .strict();

export function meRoutes() {
  const r = new Hono<AppEnv>();

  r.get('/', (c) => c.json({ user: c.get('user') }));

  r.patch('/', async (c) => {
    const body = patchSchema.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid' }, 400);
    const db = c.get('db');
    const id = c.get('user').id;
    const p = body.data;
    db.prepare(
      `UPDATE users SET name = COALESCE(?, name), role = COALESCE(?, role), lang = COALESCE(?, lang),
         onboarded = CASE WHEN ? THEN 1 ELSE onboarded END WHERE id = ?`
    ).run(p.name ?? null, p.role ?? null, p.lang ?? null, p.onboarded ? 1 : 0, id);
    return c.json({ user: getUser(db, id) });
  });

  return r;
}
