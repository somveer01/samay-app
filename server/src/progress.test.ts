import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, weekStart } from './progress.ts';
import { testApp } from './test-helpers.ts';

test('weeks run Monday to Sunday', () => {
  assert.equal(weekStart('2026-11-30'), '2026-11-30');
  assert.equal(weekStart('2026-12-06'), '2026-11-30');
  assert.equal(weekStart('2027-01-01'), '2026-12-28');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('week progress adds up the days and compares the same weekdays last week', async () => {
  const { call, login } = testApp();
  await login();
  const rate = { urgent: 'Y', important: 'Y', energy: 'High', productivity: 'Productive' };
  await call('PUT', '/logs/9', { date: '2026-11-30', ...rate });
  await call('PUT', '/logs/10', { date: '2026-12-01', task: 'x' });
  // Last week: Monday counts, Thursday is later than the day asked for.
  await call('PUT', '/logs/9', { date: '2026-11-23', ...rate });
  await call('PUT', '/logs/9', { date: '2026-11-26', ...rate });

  const task = (await call('POST', '/tasks', { date: '2026-12-01', name: 'a', urgent: true, important: true })).json.task;
  await call('POST', '/tasks', { date: '2026-12-01', name: 'b', urgent: false, important: true });
  await call('PATCH', `/tasks/${task.id}`, { done: true });
  await call('POST', '/focus/sessions', { date: '2026-11-30', mode: 'classic', minutes: 25 });
  await call('PUT', '/checks/energy', { date: '2026-12-02', item: '0-0', on: true });
  await call('PUT', '/checks/techniques', { date: '2026-12-02', technique: 1, on: true });

  const { status, json } = await call('GET', '/report/week?date=2026-12-02');
  assert.equal(status, 200);
  assert.equal(json.start, '2026-11-30');
  assert.equal(json.days.length, 7);
  assert.deepEqual(json.total, { logged: 2, productive: 1, tasks: 2, tasksDone: 1, focus: 25, goals: {}, matrix: { YY: 1, YN: 0, NY: 0, NN: 0 }, activeDays: 3 });
  assert.equal(json.previous.logged, 1);
  assert.equal(json.days[2].energy, 1);
  assert.equal(json.days[2].techniques, 1);
  assert.equal((await call('GET', '/report/week?date=bad')).status, 400);
});
