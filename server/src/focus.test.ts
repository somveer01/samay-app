import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './test-helpers.ts';

test('distraction notebook: add, classify, count, delete', async () => {
  const { call, login } = testApp();
  await login();
  const a = (await call('POST', '/thoughts', { text: 'Fees ki last date?' })).json.thought;
  assert.deepEqual({ type: a.type, action: a.action }, { type: 2, action: 4 });
  await call('POST', '/thoughts', { text: 'Exam fail ho gaya toh?', type: 5, action: 2 });
  await call('PATCH', `/thoughts/${a.id}`, { type: 0, action: 1 });

  const list = (await call('GET', '/thoughts')).json;
  assert.equal(list.thoughts.length, 2);
  assert.deepEqual(list.counts, [1, 0, 0, 0, 0, 1, 0]);

  assert.equal((await call('POST', '/thoughts', { text: 'x', type: 9 })).status, 400);
  assert.equal((await call('DELETE', `/thoughts/${a.id}`)).status, 200);
  assert.equal((await call('GET', '/thoughts')).json.thoughts.length, 1);
});

test('focus sessions add up per day and week', async () => {
  const { call, login } = testApp();
  await login();
  await call('POST', '/focus/sessions', { date: '2026-11-30', mode: 'classic', minutes: 25 });
  await call('POST', '/focus/sessions', { date: '2026-11-30', mode: 'long', minutes: 50 });
  await call('POST', '/focus/sessions', { date: '2026-11-26', mode: 'classic', minutes: 25 });
  await call('POST', '/focus/sessions', { date: '2026-11-01', mode: 'classic', minutes: 25 });
  const s = (await call('GET', '/focus/stats?date=2026-11-30')).json;
  assert.deepEqual(s.today, { sessions: 2, minutes: 75 });
  assert.deepEqual(s.week, { sessions: 3, minutes: 100 });
  assert.equal((await call('POST', '/focus/sessions', { date: '2026-11-30', mode: 'turbo', minutes: 5 })).status, 400);
});

test('settings default and update', async () => {
  const { call, login } = testApp();
  await login();
  assert.deepEqual((await call('GET', '/settings')).json.settings, { socialLimit: 45, pomodoroMode: null });
  assert.deepEqual((await call('PATCH', '/settings', { pomodoroMode: 'long' })).json.settings, { socialLimit: 45, pomodoroMode: 'long' });
  assert.deepEqual((await call('PATCH', '/settings', { socialLimit: 30 })).json.settings, { socialLimit: 30, pomodoroMode: 'long' });
});
