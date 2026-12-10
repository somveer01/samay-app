import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultEnds, durationName, fromFourAm, longestSpan, parseClock, rangeName, resetEmpty, scheduleOn, setSlotEnd, slotsFor } from './slots.ts';
import { testApp } from './test-helpers.ts';

const day = '2026-11-30';
const at = (h: number, m = 0) => h * 60 + m;

test('durationName shows hours and minutes', () => {
  assert.equal(durationName(150, 'hi'), '2 ghante 30 min');
  assert.equal(durationName(60, 'hi'), '1 ghanta');
  assert.equal(durationName(45, 'hi'), '45 min');
  assert.equal(durationName(150, 'en'), '2 hr 30 min');
});

test('longestSpan joins touching intervals and picks the longest', () => {
  assert.deepEqual(longestSpan([]), null);
  assert.deepEqual(longestSpan([[540, 600]]), [540, 600]);
  assert.deepEqual(longestSpan([[360, 420], [600, 660], [540, 600], [600, 630]]), [540, 660]);
});

test('default slots start at 12am and cover the calendar day', () => {
  const slots = slotsFor();
  assert.equal(slots.length, 24);
  assert.equal(rangeName(slots[0].start, slots[0].end), '12am-1am');
  assert.equal(rangeName(slots[12].start, slots[12].end), '12pm-1pm');
  assert.equal(rangeName(slots[23].start, slots[23].end), '11pm-12am');
  assert.equal(slots[23].hour, 23);
});

test('changing one end moves every later slot', () => {
  const r = setSlotEnd(undefined, 1, at(2, 30), []);
  assert.ok('ends' in r);
  const names = slotsFor(r.ends).map((s) => rangeName(s.start, s.end));
  assert.deepEqual(names.slice(0, 4), ['12am-1am', '1am-2:30am', '2:30am-3:30am', '3:30am-4:30am']);
  // The last slot that fits stops at midnight.
  assert.equal(names.at(-1), '11:30pm-12am');

  // Shorter slots leave time over: the last one stretches to midnight.
  const short = setSlotEnd(undefined, 0, at(0, 30), []);
  assert.ok('ends' in short);
  assert.equal(rangeName(slotsFor(short.ends)[23].start, slotsFor(short.ends)[23].end), '10:30pm-12am');
});

test('times saved for a 4am start are kept from 4am onwards', () => {
  // Old layout: slot 0 was 4am-5am; here 5am was moved to end at 6:30am.
  const old = Array.from({ length: 24 }, (_, i) => (i < 1 ? at(5) : at(6, 30) + 60 * (i - 1)));
  const names = slotsFor(fromFourAm(old)).map((s) => rangeName(s.start, s.end));
  assert.deepEqual(names.slice(0, 7), ['12am-1am', '1am-2am', '2am-3am', '3am-4am', '4am-5am', '5am-6:30am', '6:30am-7:30am']);
  assert.equal(names.at(-1), '11:30pm-12am');
});

const names = (ends: number[], n = 6) => slotsFor(ends).slice(0, n).map((s) => rangeName(s.start, s.end));
const endsOf = (r: ReturnType<typeof setSlotEnd>) => { assert.ok('ends' in r, JSON.stringify(r)); return r.ends; };

test('filled slots keep their times when an earlier slot changes', () => {
  // Slot 3 (3am-4am) is filled.
  const longer = endsOf(setSlotEnd(undefined, 0, at(2, 30), [3]));
  assert.deepEqual(names(longer, 4), ['12am-2:30am', '2:30am-3am', '3am-4am', '4am-5am']);
  assert.equal(slotsFor(longer).find((s) => s.start === at(3))?.hour, 3);
  // Ending exactly where it starts leaves no empty slot between; shrinking brings them back.
  const exact = endsOf(setSlotEnd(undefined, 0, at(3), [3]));
  assert.deepEqual(names(exact, 3), ['12am-3am', '3am-4am', '4am-5am']);
  assert.deepEqual(names(endsOf(setSlotEnd(exact, 0, at(1), [3])), 4), ['12am-1am', '1am-2am', '2am-3am', '3am-4am']);
});

test('the next filled slot moves only with permission', () => {
  assert.deepEqual(setSlotEnd(undefined, 0, at(1, 30), [0, 1, 2]), { error: 'moves_next' });
  assert.deepEqual(names(endsOf(setSlotEnd(undefined, 0, at(1, 30), [0, 1, 2], true)), 3), ['12am-1:30am', '1:30am-2am', '2am-3am']);
  assert.deepEqual(setSlotEnd(undefined, 0, at(2), [1], true), { error: 'overlaps' });
});

test('reset only touches empty slots', () => {
  let ends = endsOf(setSlotEnd(undefined, 0, at(2, 30), []));
  ends = endsOf(setSlotEnd(ends, 1, at(4, 30), [0]));
  assert.deepEqual(names(resetEmpty(ends, [0, 1]), 3), ['12am-2:30am', '2:30am-4:30am', '4:30am-5:30am']);
  assert.deepEqual(resetEmpty(ends, []), defaultEnds());
  const later = endsOf(setSlotEnd(undefined, 2, at(4, 15), []));
  assert.deepEqual(names(resetEmpty(later, [3]), 5), ['12am-1am', '1am-2am', '2am-4:15am', '4:15am-5:15am', '5:15am-6:15am']);
});

test('bad end times are refused', () => {
  assert.deepEqual(setSlotEnd(undefined, 1, at(1), []), { error: 'bad_time' });
  assert.deepEqual(setSlotEnd(undefined, 0, at(16), []), { error: 'bad_time' });
  assert.deepEqual(setSlotEnd(undefined, 23, at(24), []), { error: 'bad_time' });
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
  assert.deepEqual(merged.json.hour, { hour: 9, task: 'Lecture', urgent: 'Y', important: 'Y', energy: 'High', productivity: 'Productive', goal: -1 });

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
  const set = await call('PUT', '/logs/times', { date: day, hour: 0, end: at(1, 30) });
  assert.equal(set.status, 200);
  await call('PUT', '/logs/0', { date: day, urgent: 'Y', important: 'Y', energy: 'High', productivity: 'Productive' });
  await call('PUT', '/logs/1', { date: day, urgent: 'N', important: 'N' });
  const { report } = (await call('GET', `/report?date=${day}`)).json;
  assert.deepEqual(report.matrix, { YY: 1.5, YN: 0, NY: 0, NN: 1 });
  assert.deepEqual(report.best, [at(0), at(1, 30)]);

  assert.equal((await call('GET', '/logs?date=2026-12-02')).json.ends[0], at(1, 30));
  // A later day that has been filled in keeps its times when an earlier day changes.
  await call('PUT', '/logs/23', { date: '2026-12-02', task: 'late' });
  const before = (await call('GET', '/logs?date=2026-12-02')).json.ends;
  assert.equal((await call('PUT', '/logs/times', { date: day, hour: 0, end: at(3) })).json.error, 'overlaps');
  assert.equal((await call('PUT', '/logs/times', { date: day, hour: 0, end: at(2), move: true })).status, 200);
  assert.deepEqual((await call('GET', '/logs?date=2026-12-02')).json.ends, before);
  assert.equal((await call('GET', '/logs?date=2026-11-29')).json.ends[0], at(1));
  assert.equal((await call('PUT', '/logs/times', { date: day, hour: 0, end: at(0) })).json.error, 'bad_time');
  // Reset leaves this day's filled slots (12am-2am and the one after it) alone.
  const kept = slotsFor((await call('GET', `/logs?date=${day}`)).json.ends).slice(0, 2);
  assert.deepEqual(slotsFor((await call('PUT', '/logs/times', { date: day, reset: true })).json.ends).slice(0, 2), kept);
});
