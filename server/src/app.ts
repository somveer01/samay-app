import { Hono } from 'hono';
import type { Config } from './config.ts';
import type { Db } from './db/index.ts';
import type { Mailer } from './mail/mailer.ts';

export interface Deps {
  config: Config;
  db: Db;
  mailer: Mailer;
}

export function createApp(deps: Deps) {
  const { config, mailer } = deps;
  const api = new Hono();

  api.get('/health', (c) =>
    c.json({ mode: config.mode, adapters: { mailer: mailer.kind, db: 'sqlite' }, version: config.version })
  );

  api.notFound((c) => c.json({ error: 'not_found' }, 404));
  api.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'server_error' }, 500);
  });

  const app = new Hono();
  app.route('/api', api);
  return app;
}
