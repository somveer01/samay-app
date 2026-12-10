import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './test-helpers.ts';
import { carryItem, cleanTopics, fillTopics } from './topics.ts';

const at = (h: number, m = 0) => h * 60 + m;
const item = (from: number, to: number, task: string, note?: string) => ({ start: at(from), end: at(to), task, ...(note && { note }) });

test('topics are trimmed and a repeat under the same goal is dropped', () => {
  assert.deepEqual(cleanTopics([{ goal: ' Azure ', title: ' VNet ' }, { goal: 'azure', title: 'vnet', done: '2026-12-10' }, { goal: 'Gym', title: 'VNet' }]),
    [{ goal: 'Azure', title: 'VNet', done: '2026-12-10' }, { goal: 'Gym', title: 'VNet' }]);
  for (const bad of [{ goal: '', title: 'a' }, { goal: 'a', title: ' ' }, { goal: 'a', title: 'b', done: 'kal' }]) {
    assert.deepEqual(cleanTopics([bad]), { error: 'bad_topics' });
  }
});

test('new items get the next unfinished topics, one each', () => {
  const topics = [{ goal: 'Azure', title: 'Intro', done: '2026-12-09' }, { goal: 'Azure', title: 'VNet' }, { goal: 'Azure', title: 'Storage' }];
  const out = fillTopics([item(9, 10, 'Azure'), item(11, 12, 'Azure'), item(13, 14, 'Azure'), item(15, 16, 'Gym')], [], topics);
  assert.deepEqual(out.map((i) => i.note), ['VNet', 'Storage', undefined, undefined]);
  // A topic already in the day is not repeated, and what was written stays.
  assert.deepEqual(fillTopics([item(11, 12, 'azure')], [item(9, 10, 'Azure', 'vnet')], topics).map((i) => i.note), ['Storage']);
  assert.deepEqual(fillTopics([item(11, 12, 'Azure', 'my own')], [], topics).map((i) => i.note), ['my own']);
});

test('an unfinished item moves to the same time, or the next free one', () => {
  const vnet = item(9, 11, 'Azure', 'VNet');
  assert.deepEqual(carryItem([], vnet), [vnet]);
  assert.deepEqual(carryItem([item(10, 12, 'Gym')], vnet), [item(10, 12, 'Gym'), item(12, 14, 'Azure', 'VNet')]);
  assert.deepEqual(carryItem([item(9, 24, 'Office')], vnet), [item(0, 2, 'Azure', 'VNet'), item(9, 24, 'Office')]);
  assert.deepEqual(carryItem([item(0, 24, 'Trip')], vnet), { error: 'no_room' });
  assert.deepEqual(carryItem([item(14, 15, 'azure', 'vnet')], vnet), { error: 'exists' });
});

test('topics are saved, and follow a renamed goal', async () => {
  const { call, login } = testApp();
  await login();
  const topics = [{ goal: 'Padhai', title: 'VNet' }];
  assert.deepEqual((await call('PUT', '/topics', { topics })).json.topics, topics);
  assert.deepEqual((await call('GET', '/topics')).json.topics, topics);
  assert.equal((await call('PUT', '/topics', { topics: [{ goal: 'x', title: '' }] })).json.error, 'bad_topics');
  await call('PUT', '/week/goals', { goals: [{ from: 0, name: 'Azure' }], was: ['Padhai'] });
  assert.deepEqual((await call('GET', '/topics')).json.topics, [{ goal: 'Azure', title: 'VNet' }]);
  await call('PUT', '/topics', { topics: [] });
  assert.deepEqual((await call('GET', '/topics')).json.topics, []);
});
