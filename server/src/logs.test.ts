import assert from 'node:assert/strict';
import { test } from 'node:test';
import { longestRun } from './report.ts';
import { testApp } from './test-helpers.ts';

const day = '2026-11-30';

test('longestRun picks the longest consecutive block', () => {
  assert.deepEqual(longestRun([]), null);
  assert.deepEqual(longestRun([9]), [9, 10]);
  assert.deepEqual(longestRun([6, 9, 10, 11, 16, 17]), [9, 12]);
  assert.deepEqual(longestRun([10, 9, 9]), [9, 11]);
});

test('logging hours merges fields and clears empty rows', async () => {
  const { call, login } = testApp();
  await login();
  assert.equal((await call('PUT', '/logs/9', { date: day, task: 'Lecture' })).status, 200);
  const merged = await call('PUT', '/logs/9', { date: day, urgent: 'Y', important: 'Y', energy: 'High', productivity: 'Productive' });
  assert.deepEqual(merged.json.hour, { hour: 9, task: 'Lecture', urgent: 'Y', important: 'Y', energy: 'High', productivity: 'Productive' });

  await call('PUT', '/logs/22', { date: day, task: 'temp' });
  assert.equal((await call('PUT', '/logs/22', { date: day, task: '' })).json.hour, null);
  assert.deepEqual((await call('GET', `/logs?date=${day}`)).json.hours.map((h: { hour: number }) => h.hour), [9]);

  assert.equal((await call('PUT', '/logs/24', { date: day, task: 'x' })).status, 400);
  assert.equal((await call('PUT', '/logs/5', { date: day, energy: 'Super' })).status, 400);
});

test('day report matches the Excel matrix and finds best hours', async () => {
  const { call, login } = testApp();
  await login();
  const rows: [number, string, string, string, string][] = [
    [6, 'N', 'Y', 'High', 'Productive'],
    [9, 'Y', 'Y', 'High', 'Productive'],
    [10, 'N', 'Y', 'High', 'Productive'],
    [11, 'Y', 'N', 'Medium', 'Neutral'],
    [14, 'N', 'N', 'Low', 'Not Productive'],
    [20, 'N', 'N', 'Low', 'Not Productive']
  ];
  for (const [h, u, i, e, p] of rows) await call('PUT', `/logs/${h}`, { date: day, task: `t${h}`, urgent: u, important: i, energy: e, productivity: p });
  await call('PUT', '/logs/21', { date: day, task: 'unrated' });

  const { report } = (await call('GET', `/report?date=${day}`)).json;
  assert.equal(report.logged, 7);
  assert.equal(report.rated, 6);
  assert.deepEqual(report.matrix, { YY: 1, YN: 1, NY: 2, NN: 2 });
  assert.deepEqual(report.energy, { High: 3, Medium: 1, Low: 2 });
  assert.deepEqual(report.best, [9, 11]);

  // Best over a week: another day adds hour 11 as a peak, joining 9–10 into 9–12.
  await call('PUT', '/logs/11', { date: '2026-11-28', energy: 'High', productivity: 'Productive' });
  await call('PUT', '/logs/11', { date: '2026-11-01', energy: 'High', productivity: 'Productive', task: 'too old' });
  const best = (await call('GET', `/report/best?date=${day}&days=7`)).json;
  assert.deepEqual(best.best, [9, 12]);
});
