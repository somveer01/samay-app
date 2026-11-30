import { Hono } from 'hono';
import { z } from 'zod';
import type { Deps } from '../app.ts';
import { checkCode, newCode, storeCode } from '../auth/otp.ts';
import { endSession, getUser, startSession } from '../auth/session.ts';

const emailSchema = z.string().trim().toLowerCase().max(254).email();
const langSchema = z.enum(['hi', 'en']);

export function authRoutes({ config, db, mailer }: Deps) {
  const r = new Hono();

  r.post('/request-otp', async (c) => {
    const body = z.object({ email: emailSchema, lang: langSchema.optional() }).safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid_email' }, 400);
    const { email } = body.data;
    const code = newCode();
    const wait = storeCode(db, email, code);
    if (wait > 0) return c.json({ error: 'too_soon', retryAfter: Math.ceil(wait / 1000) }, 429);

    const existing = db.prepare('SELECT lang FROM users WHERE email = ?').get(email) as { lang: 'hi' | 'en' } | undefined;
    try {
      await mailer.sendOtp(email, code, existing?.lang ?? body.data.lang ?? 'hi');
    } catch (err) {
      console.error('OTP mail failed', err);
      db.prepare('DELETE FROM otp_codes WHERE email = ?').run(email);
      return c.json({ error: 'mail_failed' }, 502);
    }
    // devCode only ever leaves the server in mock mode, where no email is sent.
    return c.json(config.mode === 'mock' ? { ok: true, devCode: code } : { ok: true });
  });

  r.post('/verify-otp', async (c) => {
    const body = z
      .object({ email: emailSchema, code: z.string().trim().regex(/^\d{6}$/), lang: langSchema.optional() })
      .safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'wrong_code' }, 400);
    const { email, code } = body.data;

    const result = checkCode(db, email, code);
    if (!result.ok) {
      const status = result.reason === 'too_many' ? 429 : 400;
      return c.json({ error: result.reason, attemptsLeft: result.attemptsLeft }, status);
    }

    db.prepare('INSERT INTO users (email, lang) VALUES (?, ?) ON CONFLICT (email) DO NOTHING').run(email, body.data.lang ?? 'hi');
    const { id } = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as { id: number };
    startSession(c, db, id);
    const user = getUser(db, id);
    return c.json({ user, needsOnboarding: !user.onboarded });
  });

  r.post('/logout', (c) => {
    endSession(c, db);
    return c.json({ ok: true });
  });

  return r;
}
