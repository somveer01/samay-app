import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanPlan, compare } from './dayplan.ts';
import type { HourLog } from './report.ts';
import { testApp } from './test-helpers.ts';

const at = (h: number, m = 0) => h * 60 + m;
const log = (hour: number, task: string): HourLog => ({ hour, task, urgent: '', important: '', energy: '', productivity: '' });

test('a plan is sorted, trimmed and may not overlap', () => {
  assert.deepEqual(cleanPlan([{ start: at(11), end: at(12), task: ' B ' }, { start: at(9), end: at(11), task: 'A' }]),
    [{ start: at(9), end: at(11), task: 'A' }, { start: at(11), end: at(12), task: 'B' }]);
  assert.deepEqual(cleanPlan([{ start: at(9), end: at(11), task: 'A' }, { start: at(10), end: at(12), task: 'B' }]), { error: 'overlap' });
  for (const bad of [{ start: at(9), end: at(9), task: 'A' }, { start: at(9), end: at(10), task: ' ' }, { start: at(23), end: at(25), task: 'A' }]) {
    assert.deepEqual(cleanPlan([bad]), { error: 'bad_plan' });
  }
});

test('compare shows time on plan, at other times, and unplanned work', () => {
  const plan = [{ start: at(9), end: at(11), task: 'Padhai' }, { start: at(11), end: at(12), task: 'Gym' }];
  const c = compare(plan, [log(9, 'padhai '), log(10, 'Phone'), log(15, 'Padhai'), log(16, 'TV')]);
  const [study, gym] = c.items;
  assert.equal(study.onTime, 60);
  assert.equal(study.done, 120);
  assert.deepEqual(study.during, [{ task: 'padhai', minutes: 60 }, { task: 'Phone', minutes: 60 }]);
  assert.equal(gym.done, 0);
  assert.equal(c.planned, 180);
  assert.equal(c.followed, 120);
  assert.deepEqual(c.unplanned, [{ task: 'Phone', minutes: 60 }, { task: 'TV', minutes: 60 }]);
});

test('time is never counted twice, and extra time shows on the item', () => {
  const plan = [{ start: at(9), end: at(10), task: 'Padhai' }, { start: at(14), end: at(15), task: 'Padhai' }];
  const c = compare(plan, [log(9, 'Padhai'), log(10, 'Padhai'), log(11, 'Padhai')]);
  assert.deepEqual(c.items.map((i) => i.done), [120, 60]);
  assert.equal(c.followed, 120);
  assert.deepEqual(c.unplanned, []);
});

test('plans are saved per day', async () => {
  const { call, login } = testApp();
  await login();
  const items = [{ start: at(9), end: at(11), task: 'Padhai' }];
  assert.deepEqual((await call('PUT', '/plan', { date: '2026-12-11', items })).json.items, items);
  assert.deepEqual((await call('GET', '/plan?date=2026-12-11')).json.items, items);
  assert.deepEqual((await call('GET', '/plan?date=2026-12-10')).json.items, []);
  assert.equal((await call('PUT', '/plan', { date: '2026-12-11', items: [...items, ...items] })).json.error, 'overlap');
  await call('PUT', '/plan', { date: '2026-12-11', items: [] });
  assert.deepEqual((await call('GET', '/plan?date=2026-12-11')).json.items, []);
});

test('a log counts for the item its goal is named after', () => {
  const c = compare([{ start: at(9), end: at(11), task: 'Padhai' }], [{ ...log(9, 'Physics'), goal: 1 }, { ...log(10, ''), goal: 1 }], undefined, ['Gym', 'Padhai']);
  assert.equal(c.items[0].done, 120);
  assert.deepEqual(c.items[0].during, [{ task: 'Physics', minutes: 60 }, { task: 'Padhai', minutes: 60 }]);
  assert.deepEqual(c.unplanned, []);
});

test('the detail of a planned item is kept, and logging it counts', () => {
  const plan = cleanPlan([{ start: at(9), end: at(10), task: 'Azure', note: ' VNet chapter ' }]);
  assert.deepEqual(plan, [{ start: at(9), end: at(10), task: 'Azure', note: 'VNet chapter' }]);
  assert.ok(Array.isArray(plan));
  assert.equal(compare(plan, [log(9, 'vnet chapter')]).items[0].done, 60);
  assert.deepEqual(cleanPlan([{ start: at(9), end: at(10), task: 'Azure', note: 'x'.repeat(301) }]), { error: 'bad_plan' });
});
