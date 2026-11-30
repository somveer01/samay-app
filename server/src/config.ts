import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export type AppMode = 'mock' | 'live';

export interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export interface Config {
  mode: AppMode;
  port: number;
  version: string;
  dbPath: string;
  webDist: string;
  smtp: SmtpConfig | null;
}

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

// The mode is chosen ONLY by APP_MODE. Never infer "live" from a key happening to exist
// in the environment (a stray global API key must not flip behaviour).
function readMode(): AppMode {
  const raw = (process.env.APP_MODE ?? 'mock').trim().toLowerCase();
  if (raw !== 'mock' && raw !== 'live') {
    throw new Error(`APP_MODE must be "mock" or "live", got "${raw}"`);
  }
  return raw;
}

function readSmtp(mode: AppMode): SmtpConfig | null {
  if (mode !== 'live') return null;
  const need = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'MAIL_FROM'] as const;
  const missing = need.filter((k) => !process.env[k] || process.env[k] === 'CHANGE_ME');
  if (missing.length) throw new Error(`APP_MODE=live needs ${missing.join(', ')} in .env`);
  return {
    host: process.env.SMTP_HOST!,
    port: Number(process.env.SMTP_PORT),
    user: process.env.SMTP_USER!,
    pass: process.env.SMTP_PASS!,
    from: process.env.MAIL_FROM!
  };
}

export function loadConfig(): Config {
  const mode = readMode();
  return {
    mode,
    port: Number(process.env.PORT ?? 8787),
    version: pkg.version,
    dbPath: process.env.DB_PATH ?? fileURLToPath(new URL('../data/samay.db', import.meta.url)),
    webDist: fileURLToPath(new URL('../../web/dist', import.meta.url)),
    smtp: readSmtp(mode)
  };
}
