import assert from 'node:assert/strict';
import { test } from 'node:test';
import { removeBlock, scheduledGoal, scheduledMinutes, setBlockEnd, splitBlock, upgradePlan, validDay, type Block } from './week.ts';

const day: Block[] = [{ end: 360, cat: 7 }, { end: 840, cat: 2 }, { end: 1440, cat: 0 }];
const ends = (b: Block[] | { error: string }) => (Array.isArray(b) ? b.map((x) => x.end) : b);

test('moving a block end gives the time to the next block', () => {
  assert.deepEqual(ends(setBlockEnd(day, 0, 420)), [420, 840, 1440]);
  assert.deepEqual(ends(setBlockEnd(day, 1, 900)), [360, 900, 1440]);
  assert.deepEqual(setBlockEnd(day, 1, 1438), { error: 'covers_next' });
  assert.deepEqual(setBlockEnd(day, 1, 362), { error: 'bad_time' });
  assert.deepEqual(setBlockEnd(day, 2, 1440), { error: 'bad_time' });
});

test('split adds a block with no goal; remove gives its time to the one before', () => {
  const split = splitBlock(day, 1, 600);
  assert.ok(Array.isArray(split));
  assert.deepEqual(split.map((b) => [b.end, b.cat]), [[360, 7], [600, 2], [840, -1], [1440, 0]]);
  assert.deepEqual(splitBlock(day, 1, 362), { error: 'bad_time' });
  assert.deepEqual(removeBlock(split, 2)?.map((b) => [b.end, b.cat]), [[360, 7], [840, 2], [1440, 0]]);
  assert.deepEqual(removeBlock(day, 0)?.map((b) => b.end), [840, 1440]);
  assert.equal(removeBlock([{ end: 1440, cat: 0 }], 0), null);
});

test('a day is valid only from 12am to 12am', () => {
  assert.equal(validDay(day, 9), true);
  assert.equal(validDay(day, 3), false);
  assert.equal(validDay([{ end: 1300, cat: 0 }], 9), false);
  assert.equal(validDay([{ end: 10, cat: 0 }, { end: 1440, cat: -2 }], 9), false);
});

test('a week saved as eight goals a day gets block times', () => {
  const old = Array.from({ length: 7 }, () => [7, 0, 2, 3, 4, 5, 6, 8]);
  const up = upgradePlan(old);
  assert.deepEqual(up?.[0].map((b) => b.end), [360, 480, 840, 960, 1080, 1200, 1320, 1440]);
  assert.equal(up?.[3][7].cat, 8);
  assert.deepEqual(upgradePlan(up), up);
  assert.equal(upgradePlan(null), null);
});

test('the scheduled goal of a slot is the one covering most of it', () => {
  assert.equal(scheduledGoal(day, 0, 60), 7);
  assert.equal(scheduledGoal(day, 330, 450), 2);
  assert.equal(scheduledGoal([{ end: 1440, cat: -1 }], 0, 60), -1);
  assert.deepEqual(scheduledMinutes([day, day], [0, 1]), { 7: 720, 2: 960, 0: 1200 });
});
