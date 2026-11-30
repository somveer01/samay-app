import { createApp } from './app.ts';
import type { Config } from './config.ts';
import { openDb } from './db/index.ts';
import { MockMailer } from './mail/mock.ts';

export function testApp() {
  const config: Config = { mode: 'mock', port: 0, version: 'test', dbPath: ':memory:', webDist: '', smtp: null };
  const db = openDb(':memory:');
  const mailer = new MockMailer();
  const app = createApp({ config, db, mailer });

  let cookie = '';
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`http://localhost/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0].endsWith('=') ? '' : set.split(';')[0];
    const json = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
    return { status: res.status, json: json as any };
  };

  const login = async (email = 'test@example.com', role: 'student' | 'pro' = 'student') => {
    const req = await call('POST', '/auth/request-otp', { email });
    await call('POST', '/auth/verify-otp', { email, code: req.json.devCode });
    await call('PATCH', '/me', { role, onboarded: true });
  };

  return { app, db, mailer, call, login };
}
