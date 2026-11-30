import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './test-helpers.ts';

test('health reports mock mode', async () => {
  const { call } = testApp();
  const r = await call('GET', '/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { mode: 'mock', adapters: { mailer: 'mock', db: 'sqlite' }, version: 'test' });
});

test('unknown API paths are a JSON 404, even with a web catch-all mounted', async () => {
  const { app, call } = testApp();
  app.get('*', (c) => c.html('<web app>'));
  const r = await call('GET', '/nope');
  assert.equal(r.status, 404);
  assert.deepEqual(r.json, { error: 'not_found' });
});

test('OTP login creates a user, a session and needs onboarding', async () => {
  const { call, mailer } = testApp();
  assert.equal((await call('GET', '/me')).status, 401);

  const req = await call('POST', '/auth/request-otp', { email: '  Riya@Example.com ' });
  assert.equal(req.status, 200);
  assert.match(req.json.devCode, /^\d{6}$/);
  assert.equal(mailer.sent[0].to, 'riya@example.com');

  const ver = await call('POST', '/auth/verify-otp', { email: 'riya@example.com', code: req.json.devCode });
  assert.equal(ver.status, 200);
  assert.equal(ver.json.needsOnboarding, true);
  assert.equal(ver.json.user.email, 'riya@example.com');

  const me = await call('PATCH', '/me', { name: 'Riya', role: 'pro', lang: 'en', onboarded: true });
  assert.equal(me.status, 200);
  assert.deepEqual(
    { name: me.json.user.name, role: me.json.user.role, lang: me.json.user.lang, onboarded: me.json.user.onboarded },
    { name: 'Riya', role: 'pro', lang: 'en', onboarded: true }
  );

  assert.equal((await call('POST', '/auth/logout')).status, 200);
  assert.equal((await call('GET', '/me')).status, 401);
});

test('a code can be used once', async () => {
  const { call } = testApp();
  const req = await call('POST', '/auth/request-otp', { email: 'a@example.com' });
  assert.equal((await call('POST', '/auth/verify-otp', { email: 'a@example.com', code: req.json.devCode })).status, 200);
  assert.equal((await call('POST', '/auth/verify-otp', { email: 'a@example.com', code: req.json.devCode })).json.error, 'no_code');
});

test('wrong codes lock out after 5 tries', async () => {
  const { call } = testApp();
  const req = await call('POST', '/auth/request-otp', { email: 'b@example.com' });
  const wrong = req.json.devCode === '000000' ? '111111' : '000000';
  for (let i = 4; i >= 1; i--) {
    const r = await call('POST', '/auth/verify-otp', { email: 'b@example.com', code: wrong });
    assert.equal(r.json.error, 'wrong_code');
    assert.equal(r.json.attemptsLeft, i);
  }
  assert.equal((await call('POST', '/auth/verify-otp', { email: 'b@example.com', code: wrong })).status, 429);
  assert.equal((await call('POST', '/auth/verify-otp', { email: 'b@example.com', code: req.json.devCode })).status, 429);
});

test('resend is rate limited and bad input rejected', async () => {
  const { call } = testApp();
  assert.equal((await call('POST', '/auth/request-otp', { email: 'not-an-email' })).status, 400);
  assert.equal((await call('POST', '/auth/request-otp', { email: 'c@example.com' })).status, 200);
  const again = await call('POST', '/auth/request-otp', { email: 'c@example.com' });
  assert.equal(again.status, 429);
  assert.ok(again.json.retryAfter > 0);
  await call('POST', '/auth/request-otp', { email: 'd@example.com' });
  assert.equal((await call('PATCH', '/me', { role: 'boss' })).status, 401);
});
