import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { requireUser, type AppEnv } from './auth/session.ts';
import type { Config } from './config.ts';
import type { Db } from './db/index.ts';
import type { Mailer } from './mail/mailer.ts';
import { authRoutes } from './routes/auth.ts';
import { focusRoutes, settingsRoutes, thoughtRoutes } from './routes/focus.ts';
import { logRoutes, reportRoutes } from './routes/logs.ts';
import { meRoutes } from './routes/me.ts';
import { checkRoutes, goalRoutes, weekRoutes, dayPlanRoutes, topicRoutes } from './routes/plan.ts';
import { taskRoutes } from './routes/tasks.ts';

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
  const protectedRoutes: [string, Hono<AppEnv>][] = [
    ['/me', meRoutes()],
    ['/tasks', taskRoutes()],
    ['/logs', logRoutes()],
    ['/report', reportRoutes()],
    ['/thoughts', thoughtRoutes()],
    ['/focus', focusRoutes()],
    ['/settings', settingsRoutes()],
    ['/goals', goalRoutes()],
    ['/week', weekRoutes()],
    ['/plan', dayPlanRoutes()],
    ['/topics', topicRoutes()],
    ['/checks', checkRoutes()]
  ];
  const auth = requireUser(db);
  for (const [path, routes] of protectedRoutes) {
    api.use(path, auth);
    api.use(`${path}/*`, auth);
    api.route(path, routes);
  }

  // A catch-all route (not notFound, which a mounted sub-app ignores) so unknown API paths
  // never fall through to the web app's index.html.
  api.all('*', (c) => c.json({ error: 'not_found' }, 404));
  api.onError((err, c) => {
    console.error(err);
    return c.json({ error: 'server_error' }, 500);
  });

  const app = new Hono();
  app.use('*', secureHeaders({ crossOriginEmbedderPolicy: false }));
  app.route('/api', api);
  return app;
}
