import { Hono } from 'hono';
import { requireUser, type AppEnv } from './auth/session.ts';
import type { Config } from './config.ts';
import type { Db } from './db/index.ts';
import type { Mailer } from './mail/mailer.ts';
import { authRoutes } from './routes/auth.ts';
import { meRoutes } from './routes/me.ts';

export interface Deps {
  config: Config;
  db: Db;
  mailer: Mailer;
}

export function createApp(deps: Deps) {
  const { config, db, mailer } = deps;
  const api = new Hono<AppEnv>();

  api.get('/health', (c) =>
    c.json({ mode: config.mode, adapters: { mailer: mailer.kind, db: 'sqlite' }, version: config.version })
  );
  api.route('/auth', authRoutes(deps));

  // Everything below needs a logged-in user.
  api.use('/me/*', requireUser(db));
  api.use('/me', requireUser(db));
  api.route('/me', meRoutes());

  api.notFound((c) => c.json({ error: 'not_found' }, 404));
  api.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'server_error' }, 500);
  });

  const app = new Hono();
  app.route('/api', api);
  return app;
}
