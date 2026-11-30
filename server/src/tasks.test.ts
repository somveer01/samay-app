import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './test-helpers.ts';

const day = '2026-11-30';

test('tasks need login', async () => {
  const { call } = testApp();
  assert.equal((await call('GET', `/tasks?date=${day}`)).status, 401);
});

test('Rule of 3: fourth task on a day is refused', async () => {
  const { call, login } = testApp();
  await login();
  for (const n of ['A', 'B', 'C']) {
    assert.equal((await call('POST', '/tasks', { date: day, name: n, urgent: true, important: false })).status, 201);
  }
  const fourth = await call('POST', '/tasks', { date: day, name: 'D', urgent: false, important: true });
  assert.equal(fourth.status, 400);
  assert.equal(fourth.json.error, 'rule_of_3');
  // Another day is fine.
  assert.equal((await call('POST', '/tasks', { date: '2026-12-01', name: 'D', urgent: false, important: true })).status, 201);
  assert.equal((await call('GET', `/tasks?date=${day}`)).json.tasks.length, 3);
});

test('update, complete and delete a task; other users cannot touch it', async () => {
  const a = testApp();
  await a.login('a@example.com');
  const created = (await a.call('POST', '/tasks', { date: day, name: 'Report', urgent: true, important: true })).json.task;
  const done = await a.call('PATCH', `/tasks/${created.id}`, { done: true, name: 'Final report' });
  assert.deepEqual({ done: done.json.task.done, name: done.json.task.name }, { done: true, name: 'Final report' });

  // Same database, second user.
  await a.call('POST', '/auth/logout');
  await a.login('b@example.com');
  assert.equal((await a.call('PATCH', `/tasks/${created.id}`, { done: false })).status, 404);
  assert.equal((await a.call('DELETE', `/tasks/${created.id}`)).status, 404);
  assert.equal((await a.call('GET', `/tasks?date=${day}`)).json.tasks.length, 0);
});

test('bad task input is rejected', async () => {
  const { call, login } = testApp();
  await login();
  assert.equal((await call('POST', '/tasks', { date: 'today', name: 'x', urgent: true, important: true })).status, 400);
  assert.equal((await call('POST', '/tasks', { date: day, name: '   ', urgent: true, important: true })).status, 400);
  assert.equal((await call('GET', '/tasks')).status, 400);
});
