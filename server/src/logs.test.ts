import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultEnds, longestSpan, parseClock, rangeName, scheduleOn, setSlotEnd, slotsFor } from './slots.ts';
import { testApp } from './test-helpers.ts';

const day = '2026-11-30';
const at = (h: number, m = 0) => h * 60 + m;

test('longestSpan joins touching intervals and picks the longest', () => {
  assert.deepEqual(longestSpan([]), null);
  assert.deepEqual(longestSpan([[540, 600]]), [540, 600]);
  assert.deepEqual(longestSpan([[360, 420], [600, 660], [540, 600], [600, 630]]), [540, 660]);
});

test('default slots read like 4am-5am and cover the day', () => {
  const slots = slotsFor();
  assert.equal(slots.length, 24);
  assert.equal(rangeName(slots[0].start, slots[0].end), '4am-5am');
  assert.equal(rangeName(slots[8].start, slots[8].end), '12pm-1pm');
  assert.equal(rangeName(slots[23].start, slots[23].end), '3am-4am');
  assert.equal(slots[23].hour, 3);
});

test('changing one end moves every later slot', () => {
  const r = setSlotEnd(undefined, 5, at(6, 30), []);
  assert.ok('ends' in r);
  const names = slotsFor(r.ends).map((s) => rangeName(s.start, s.end));
  assert.deepEqual(names.slice(0, 4), ['4am-5am', '5am-6:30am', '6:30am-7:30am', '7:30am-8:30am']);
  // The last slot that fits stops at 4 am.
  assert.equal(names.at(-1), '3:30am-4am');

  // Shorter slots leave time over: the last one stretches to 4 am.
  const short = setSlotEnd(undefined, 4, at(4, 30), []);
  assert.ok('ends' in short);
  assert.equal(rangeName(slotsFor(short.ends)[23].start, slotsFor(short.ends)[23].end), '2:30am-4am');
});

test('bad end times and changes that would hide a log are refused', () => {
  assert.deepEqual(setSlotEnd(undefined, 5, at(5), []), { error: 'bad_time' });
  assert.deepEqual(setSlotEnd(undefined, 4, at(20), []), { error: 'bad_time' });
  assert.deepEqual(setSlotEnd(undefined, 3, at(28), []), { error: 'bad_time' });
  assert.deepEqual(setSlotEnd(undefined, 5, at(9), [3]), { error: 'would_hide' });
  assert.equal(parseClock('00:30', at(23)), at(24, 30));
  assert.equal(parseClock('', 0), null);
});

test('a day without its own times uses the latest earlier ones', () => {
  const ends = defaultEnds();
  assert.equal(scheduleOn({ '2026-11-28': ends }, '2026-11-27'), undefined);
  assert.equal(scheduleOn({ '2026-11-28': ends }, day), ends);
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
  assert.deepEqual(report.best, [at(9), at(11)]);

  // Best over a week: another day adds 11–12 as a peak, joining 9–11 into 9–12.
  await call('PUT', '/logs/11', { date: '2026-11-28', energy: 'High', productivity: 'Productive' });
  await call('PUT', '/logs/11', { date: '2026-11-01', energy: 'High', productivity: 'Productive', task: 'too old' });
  const best = (await call('GET', `/report/best?date=${day}&days=7`)).json;
  assert.deepEqual(best.best, [at(9), at(12)]);
});

test('custom slot times are saved, carry forward and weigh the report', async () => {
  const { call, login } = testApp();
  await login();
  const set = await call('PUT', '/logs/times', { date: day, hour: 4, end: at(5, 30) });
  assert.equal(set.status, 200);
  await call('PUT', '/logs/4', { date: day, urgent: 'Y', important: 'Y', energy: 'High', productivity: 'Productive' });
  await call('PUT', '/logs/5', { date: day, urgent: 'N', important: 'N' });
  const { report } = (await call('GET', `/report?date=${day}`)).json;
  assert.deepEqual(report.matrix, { YY: 1.5, YN: 0, NY: 0, NN: 1 });
  assert.deepEqual(report.best, [at(4), at(5, 30)]);

  assert.equal((await call('GET', '/logs?date=2026-12-02')).json.ends[0], at(5, 30));
  // A later day's last slot may not be pushed out by an earlier day's change.
  await call('PUT', '/logs/3', { date: '2026-12-02', task: 'late' });
  assert.equal((await call('PUT', '/logs/times', { date: day, hour: 5, end: at(10) })).json.error, 'would_hide');
  assert.equal((await call('GET', '/logs?date=2026-11-29')).json.ends[0], at(5));
  assert.equal((await call('PUT', '/logs/times', { date: day, hour: 4, end: at(4) })).json.error, 'bad_time');
  assert.equal((await call('PUT', '/logs/times', { date: day, reset: true })).json.ends[0], at(5));
});
