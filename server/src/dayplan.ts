// A day's plan (what to do from when to when) and how the time log compares with it.
// Shared by the API, the browser-only build and the screens.
import { slotsFor } from './slots.ts';
import type { HourLog } from './report.ts';

export const MIN_ITEM = 5;
export const MAX_ITEMS = 48;
export const TASK_MAX = 120;
export const NOTE_MAX = 300;

export interface PlanItem {
  /** Minutes from midnight. */
  start: number;
  end: number;
  task: string;
  /** What exactly to do in that time, e.g. the topic to study. */
  note?: string;
}

export type PlanError = 'bad_plan' | 'overlap';

/** Checks a whole day's plan; returns it trimmed and in time order. */
export function cleanPlan(items: unknown): PlanItem[] | { error: PlanError } {
  if (!Array.isArray(items) || items.length > MAX_ITEMS) return { error: 'bad_plan' };
  const out: PlanItem[] = [];
  for (const x of items as Partial<PlanItem>[]) {
    const task = typeof x?.task === 'string' ? x.task.trim() : '';
    const { start, end } = x ?? {};
    const note = typeof x?.note === 'string' ? x.note.trim() : '';
    if (note.length > NOTE_MAX) return { error: 'bad_plan' };
    if (!task || task.length > TASK_MAX || !Number.isInteger(start) || !Number.isInteger(end) || start! < 0 || end! > 24 * 60 || end! - start! < MIN_ITEM) return { error: 'bad_plan' };
    out.push({ start: start!, end: end!, task, ...(note && { note }) });
  }
  out.sort((a, b) => a.start - b.start);
  return out.some((x, i) => i && x.start < out[i - 1].end) ? { error: 'overlap' } : out;
}

/** Two entries mean the same work when their names match, ignoring case and extra spaces. */
export const sameName = (task: string) => task.trim().toLowerCase().replace(/\s+/g, ' ');

const counts = (log: { task: string; goal: string }, item: { task: string; note?: string }) =>
  sameName(item.task) === sameName(log.task) || (!!item.note && sameName(item.note) === sameName(log.task)) ||
  (!!log.goal && sameName(item.task) === sameName(log.goal));

const overlap = (a: { start: number; end: number }, b: { start: number; end: number }) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));

/** Give planned items named after a renamed goal its new name. */
export function renameItems(items: PlanItem[], renames: [old: string, name: string][]): PlanItem[] {
  const next = new Map(renames.map(([old, name]) => [sameName(old), name]));
  return items.map((i) => ({ ...i, task: next.get(sameName(i.task)) ?? i.task }));
}

export interface Spent { task: string; minutes: number }

export interface ItemResult extends PlanItem {
  /** Minutes logged under this name, at any time of the day. */
  done: number;
  /** Of those, minutes inside the planned time. */
  onTime: number;
  /** Everything logged inside the planned time. */
  during: Spent[];
}

export interface Comparison {
  items: ItemResult[];
  planned: number;
  /** Planned work that got done; extra time on one item does not make up for another. */
  followed: number;
  /** Logged work that was not in the plan. */
  unplanned: Spent[];
}

function addTo(list: Spent[], task: string, minutes: number) {
  const hit = list.find((x) => sameName(x.task) === sameName(task));
  if (hit) hit.minutes += minutes;
  else list.push({ task, minutes });
}

/** A log counts for a planned item when its task is the item's name or detail, or the goal chosen
 *  for it has the item's name. */
export function compare(plan: PlanItem[], rows: HourLog[], ends?: number[], goals: string[] = []): Comparison {
  const slots = new Map(slotsFor(ends).map((s) => [s.hour, s]));
  const logged = rows.flatMap((r) => {
    const s = slots.get(r.hour);
    const goal = goals[r.goal ?? -1] ?? '';
    const task = r.task.trim() || goal;
    return s && task ? [{ start: s.start, end: s.end, task, goal, left: s.end - s.start }] : [];
  }).sort((a, b) => a.start - b.start);
  const items: ItemResult[] = plan.map((p) => ({ ...p, done: 0, onTime: 0, during: [] }));

  for (const log of logged) {
    for (const item of items) {
      const both = overlap(log, item);
      if (!both) continue;
      addTo(item.during, log.task, both);
      if (!counts(log, item)) continue;
      item.onTime += both;
      item.done += both;
      log.left -= both;
    }
  }
  // The same work done at another time: fill the items still short, then count the rest as extra.
  const unplanned: Spent[] = [];
  for (const log of logged) {
    const mine = items.filter((i) => counts(log, i));
    for (const item of mine) {
      const take = Math.min(log.left, Math.max(0, item.end - item.start - item.done));
      item.done += take;
      log.left -= take;
    }
    if (!log.left) continue;
    if (mine.length) mine[0].done += log.left;
    else addTo(unplanned, log.task, log.left);
  }

  return {
    items,
    planned: items.reduce((n, i) => n + i.end - i.start, 0),
    followed: items.reduce((n, i) => n + Math.min(i.done, i.end - i.start), 0),
    unplanned
  };
}
