import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { openDb } from './db/index.ts';
import { createMailer } from './mail/mailer.ts';

const config = loadConfig();
const db = openDb(config.dbPath);
const mailer = await createMailer(config);
const app = createApp({ config, db, mailer });

// Production: serve the built web app from the same port. In dev, Vite serves it on 5173.
if (existsSync(join(config.webDist, 'index.html'))) {
  const root = relative(process.cwd(), config.webDist);
  const indexHtml = readFileSync(join(config.webDist, 'index.html'), 'utf8');
  app.use('/*', serveStatic({ root }));
  app.get('*', (c) => c.html(indexHtml));
}

serve({ fetch: app.fetch, port: config.port, hostname: '0.0.0.0' }, (info) => {
  console.log(`Samay server v${config.version} on http://localhost:${info.port}  mode=${config.mode} mailer=${mailer.kind}`);
});
