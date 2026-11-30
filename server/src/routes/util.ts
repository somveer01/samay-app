import type { Context } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/session.ts';

/** Local calendar day from the client, 'YYYY-MM-DD'. */
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function readJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T> | null> {
  const parsed = schema.safeParse(await c.req.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}

export function queryDate(c: Context): string | null {
  const parsed = dateSchema.safeParse(c.req.query('date'));
  return parsed.success ? parsed.data : null;
}

export const ctx = (c: Context<AppEnv>) => ({ db: c.get('db'), uid: c.get('user').id, user: c.get('user') });

export const bad = (c: Context, error = 'invalid') => c.json({ error }, 400);
