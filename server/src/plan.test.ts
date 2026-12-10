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

const cats = (day: { cat: number }[]) => day.map((x) => x.cat);

test('weekly plan follows the role until edited, then stays', async () => {
  const { call, login } = testApp();
  await login('w@example.com', 'student');
  const first = (await call('GET', '/week')).json;
  assert.deepEqual(cats(first.plan[0]), [7, 0, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(first.plan[0].map((x: { end: number }) => x.end), [360, 480, 840, 960, 1080, 1200, 1320, 1440]);
  assert.equal(first.cats, null);
  assert.equal(first.ideal.reduce((a: number, b: number) => a + b, 0), 100);

  // Untouched week switches with the role.
  await call('PATCH', '/me', { role: 'pro' });
  assert.deepEqual(cats((await call('GET', '/week')).json.plan[0]), [7, 0, 2, 3, 2, 5, 6, 7]);

  // After an edit the whole week is saved and no longer follows the role.
  const blocks = first.plan[0].map((x: { end: number; cat: number }, i: number) => (i === 2 ? { ...x, cat: 1 } : x));
  const edited = (await call('PUT', '/week/day', { day: 0, blocks })).json;
  assert.deepEqual(cats(edited.plan[0]), [7, 0, 1, 3, 4, 5, 6, 7]);
  assert.equal(edited.customized.plan, true);
  await call('PATCH', '/me', { role: 'student' });
  assert.deepEqual(cats((await call('GET', '/week')).json.plan[0]), [7, 0, 1, 3, 4, 5, 6, 7]);

  assert.equal((await call('PUT', '/week/ideal', { category: 8, pct: 10 })).json.ideal[8], 10);
  assert.equal((await call('PUT', '/week/ideal', { category: 9, pct: 10 })).status, 400);
  const reset = (await call('POST', '/week/reset')).json;
  assert.deepEqual(cats(reset.plan[0]), [7, 0, 2, 3, 4, 5, 6, 7]);
  assert.equal(reset.customized.plan, false);
});

test('weekly goals can be added, renamed and removed; blocks keep their goal', async () => {
  const { call, login } = testApp();
  await login('g@example.com', 'student');
  const names = ['Wellness', 'Goals', 'School / College', 'Assignments', 'Personal Projects', 'Ghar ke kaam', 'Social', 'Neend', 'Other'];
  const keep = names.map((name, from) => ({ from, name }));
  // Rename "Goals", drop "Other" and add a new goal.
  const list = [...keep.slice(0, 8).map((x) => (x.from === 1 ? { ...x, name: 'Gym' } : x)), { from: null, name: 'Guitar' }];
  const next = (await call('PUT', '/week/goals', { goals: list })).json;
  assert.deepEqual(next.cats, ['Wellness', 'Gym', 'School / College', 'Assignments', 'Personal Projects', 'Ghar ke kaam', 'Social', 'Neend', 'Guitar']);
  assert.equal(next.ideal.length, 9);
  assert.equal(next.ideal[8], 0);
  assert.equal(next.customized.goals, true);
  // The weekend's 'Goals' blocks (1) are now 'Gym'; nothing used 'Other' except none, so goals stay.
  assert.deepEqual(cats(next.plan[5]), [7, 0, 1, 4, 6, 5, 6, 7]);

  // Removing a goal leaves its blocks without one.
  const without = (await call('PUT', '/week/goals', { goals: list.filter((x) => x.from !== 7).map((x, i) => ({ from: x.from === null ? null : next.cats.indexOf(x.name), name: x.name })) })).json;
  assert.equal(without.cats.length, 8);
  assert.deepEqual(cats(without.plan[0]), [-1, 0, 2, 3, 4, 5, 6, -1]);

  assert.equal((await call('PUT', '/week/goals', { goals: [] })).status, 400);
  assert.equal((await call('PUT', '/week/goals', { goals: [{ from: 0, name: '  ' }] })).status, 400);
  assert.equal((await call('PUT', '/week/goals', { goals: [{ from: 0, name: 'a' }, { from: 0, name: 'b' }] })).status, 400);
  assert.equal((await call('PUT', '/week/ideal', { category: 8, pct: 5 })).status, 400);
});

test('weekly day times must run 12am to 12am, and a day can be copied', async () => {
  const { call, login } = testApp();
  await login('t@example.com', 'student');
  const good = [{ end: 450, cat: 7 }, { end: 1440, cat: 0 }];
  const done = (await call('PUT', '/week/day', { day: 2, blocks: good, copyTo: [3, 4] })).json;
  assert.deepEqual(done.plan[2], good);
  assert.deepEqual(done.plan[4], good);
  assert.equal(done.plan[1].length, 8);
  for (const blocks of [[{ end: 1000, cat: 0 }], [{ end: 700, cat: 0 }, { end: 702, cat: 0 }, { end: 1440, cat: 0 }], [{ end: 1440, cat: 12 }], []]) {
    assert.equal((await call('PUT', '/week/day', { day: 0, blocks })).status, 400);
  }
  assert.equal((await call('PUT', '/week/day', { day: 7, blocks: good })).status, 400);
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

test('logged goals follow the goal list when it changes', async () => {
  const { call, login } = testApp();
  await login('l@example.com', 'student');
  const date = '2026-12-07';
  await call('PUT', '/logs/9', { date, task: 'Physics', goal: 2 });
  await call('PUT', '/logs/10', { date, goal: 8 });
  const logs = async () => (await call('GET', `/logs?date=${date}`)).json.hours.map((h: { hour: number; goal: number }) => [h.hour, h.goal]);
  const names = ['Wellness', 'Goals', 'School / College', 'Assignments', 'Personal Projects', 'Ghar ke kaam', 'Social', 'Neend', 'Other'];
  // Drop the first goal and the last: later numbers move down, a goal-only row disappears.
  await call('PUT', '/week/goals', { goals: names.slice(1, 8).map((name, i) => ({ from: i + 1, name })) });
  assert.deepEqual(await logs(), [[9, 1]]);
  const week = (await call('GET', `/report/week?date=${date}`)).json;
  assert.deepEqual(week.total.goals, { 1: 60 });
  await call('POST', '/week/reset');
  assert.deepEqual(await logs(), [[9, -1]]);
});

test('renaming a goal renames it in saved plans', async () => {
  const { call, login } = testApp();
  await login('r@example.com', 'student');
  const date = '2026-12-07';
  await call('PUT', '/plan', { date, items: [{ start: 360, end: 480, task: 'Wellness' }, { start: 480, end: 540, task: 'Chai' }] });
  const was = ['Wellness', 'Goals', 'School / College', 'Assignments', 'Personal Projects', 'Ghar ke kaam', 'Social', 'Neend', 'Other'];
  const goals = was.map((name, from) => ({ from, name: from === 0 ? 'Gym' : name }));
  await call('PUT', '/week/goals', { goals, was });
  assert.deepEqual((await call('GET', `/plan?date=${date}`)).json.items.map((x: { task: string }) => x.task), ['Gym', 'Chai']);
  await call('PUT', '/week/goals', { goals: goals.map((g) => (g.from === 0 ? { ...g, name: 'Yoga' } : g)) });
  assert.equal((await call('GET', `/plan?date=${date}`)).json.items[0].task, 'Yoga');
});
