import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './test-helpers.ts';

test('SMART goals merge per field and stay separate per kind', async () => {
  const { call, login } = testApp();
  await login();
  assert.deepEqual((await call('GET', '/goals')).json.goals, { primary: null, balance: null });
  await call('PUT', '/goals/primary', { main: 'Internship in 3 months' });
  await call('PUT', '/goals/primary', { s: '1 hour, 4 days a week' });
  await call('PUT', '/goals/balance', { main: 'Work out 4x a week' });
  const g = (await call('GET', '/goals')).json.goals;
  assert.equal(g.primary.main, 'Internship in 3 months');
  assert.equal(g.primary.s, '1 hour, 4 days a week');
  assert.equal(g.balance.main, 'Work out 4x a week');
  assert.equal((await call('PUT', '/goals/other', { main: 'x' })).status, 404);
  assert.equal((await call('PUT', '/goals/primary', { zzz: 'x' })).status, 400);
});

test('weekly plan follows the role until edited, then stays', async () => {
  const { call, login } = testApp();
  await login('w@example.com', 'student');
  const first = (await call('GET', '/week')).json;
  assert.deepEqual(first.plan[0], [7, 0, 2, 3, 4, 5, 6, 7]);
  assert.equal(first.ideal.reduce((a: number, b: number) => a + b, 0), 100);

  // Untouched week switches with the role.
  await call('PATCH', '/me', { role: 'pro' });
  assert.deepEqual((await call('GET', '/week')).json.plan[0], [7, 0, 2, 3, 2, 5, 6, 7]);

  // After an edit the whole week is saved and no longer follows the role.
  const edited = (await call('PUT', '/week/plan', { day: 0, slot: 2, category: 1 })).json;
  assert.deepEqual(edited.plan[0], [7, 0, 1, 3, 2, 5, 6, 7]);
  assert.equal(edited.customized.plan, true);
  await call('PATCH', '/me', { role: 'student' });
  assert.deepEqual((await call('GET', '/week')).json.plan[0], [7, 0, 1, 3, 2, 5, 6, 7]);

  const ideal = (await call('PUT', '/week/ideal', { category: 8, pct: 10 })).json.ideal;
  assert.equal(ideal[8], 10);
  const reset = (await call('POST', '/week/reset')).json;
  assert.deepEqual(reset.plan[0], [7, 0, 2, 3, 4, 5, 6, 7]);
  assert.equal(reset.customized.plan, false);
});

test('quiz, energy, lessons and techniques round-trip', async () => {
  const { call, login } = testApp();
  await login();
  await call('PUT', '/checks/quiz/0', { answer: 'Y' });
  await call('PUT', '/checks/quiz/3', { answer: 'N' });
  await call('PUT', '/checks/quiz/3', { answer: null });
  assert.deepEqual((await call('GET', '/checks/quiz')).json.answers, { 0: 'Y' });
  assert.equal((await call('PUT', '/checks/quiz/5', { answer: 'Y' })).status, 404);

  await call('PUT', '/checks/energy', { date: '2026-11-30', item: '0-0', on: true });
  await call('PUT', '/checks/energy', { date: '2026-11-30', item: '3-2', on: true });
  await call('PUT', '/checks/energy', { date: '2026-11-30', item: '0-0', on: false });
  assert.deepEqual((await call('GET', '/checks/energy?date=2026-11-30')).json.items, ['3-2']);
  assert.equal((await call('PUT', '/checks/energy', { date: '2026-11-30', item: '4-0', on: true })).status, 400);

  await call('PUT', '/checks/lessons/0', { read: true });
  await call('PUT', '/checks/lessons/3', { read: true });
  await call('PUT', '/checks/lessons/0', { read: true });
  assert.deepEqual((await call('GET', '/checks/lessons')).json.read, [0, 3]);

  await call('PUT', '/checks/techniques', { date: '2026-11-30', technique: 1, on: true });
  await call('PUT', '/checks/techniques', { date: '2026-11-29', technique: 1, on: true });
  const tech = (await call('GET', '/checks/techniques?date=2026-11-30')).json;
  assert.deepEqual(tech.done, [1]);
  assert.equal(tech.daysThisWeek, 2);
});
