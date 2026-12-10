// Topics to get through under a goal, and moving unfinished planned work to another day.
// Shared by the API, the browser-only build and the screens.
import { MAX_ITEMS, TASK_MAX, sameName, type PlanItem } from './dayplan.ts';

export const MAX_TOPICS = 500;
export const TOPIC_MAX = 150;

export interface Topic {
  /** Name of the goal or task it belongs to. */
  goal: string;
  title: string;
  /** The day it was ticked off. */
  done?: string;
}

const key = (goal: string, title: string) => `${sameName(goal)}\n${sameName(title)}`;

/** The same topic twice under a goal is one topic; the first is kept, done if either was. */
function unique(topics: Topic[]): Topic[] {
  const seen = new Map<string, Topic>();
  for (const t of topics) {
    const first = seen.get(key(t.goal, t.title));
    if (!first) seen.set(key(t.goal, t.title), { ...t });
    else if (!first.done && t.done) first.done = t.done;
  }
  return [...seen.values()];
}

/** Checks the whole list; returns it trimmed and without repeats. */
export function cleanTopics(items: unknown): Topic[] | { error: 'bad_topics' } {
  const bad = { error: 'bad_topics' } as const;
  if (!Array.isArray(items) || items.length > MAX_TOPICS) return bad;
  const out: Topic[] = [];
  for (const x of items as Partial<Topic>[]) {
    const goal = typeof x?.goal === 'string' ? x.goal.trim() : '';
    const title = typeof x?.title === 'string' ? x.title.trim() : '';
    const done = x?.done;
    if (!goal || goal.length > TASK_MAX || !title || title.length > TOPIC_MAX) return bad;
    if (done !== undefined && !(typeof done === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(done))) return bad;
    out.push({ goal, title, ...(done && { done }) });
  }
  return unique(out);
}

export function renameTopics(topics: Topic[], renames: [old: string, name: string][]): Topic[] {
  const next = new Map(renames.map(([old, name]) => [sameName(old), name]));
  return unique(topics.map((t) => ({ ...t, goal: next.get(sameName(t.goal)) ?? t.goal })));
}

export const topicsOf = (topics: Topic[], goal: string) => topics.filter((t) => sameName(t.goal) === sameName(goal));

/** The topic a planned item is about, if its detail names one. */
export const topicFor = (topics: Topic[], item: { task: string; note?: string }) =>
  item.note ? topics.find((t) => key(t.goal, t.title) === key(item.task, item.note!)) : undefined;

/** The first topic of a goal that is not done and not already among the given items. */
export const nextTopic = (topics: Topic[], goal: string, items: PlanItem[] = []) =>
  topicsOf(topics, goal).find((t) => !t.done && !items.some((i) => key(i.task, i.note ?? '') === key(goal, t.title)));

/** Give new items without a detail their goal's next topics, one each, in list order. */
export function fillTopics(added: PlanItem[], existing: PlanItem[], topics: Topic[]): PlanItem[] {
  const placed = [...existing];
  return added.map((item) => {
    const topic = item.note ? undefined : nextTopic(topics, item.task, placed);
    const out = topic ? { ...item, note: topic.title } : item;
    placed.push(out);
    return out;
  });
}

/** Copy an item into another day's plan: at the same time if that is free, else the next free
 *  stretch of the same length, else an earlier one. */
export function carryItem(day: PlanItem[], item: PlanItem): PlanItem[] | { error: 'exists' | 'no_room' } {
  if (day.some((x) => key(x.task, x.note ?? '') === key(item.task, item.note ?? ''))) return { error: 'exists' };
  if (day.length >= MAX_ITEMS) return { error: 'no_room' };
  const length = item.end - item.start;
  const free = (start: number) => start + length <= 24 * 60 && !day.some((x) => x.start < start + length && x.end > start);
  const starts = [item.start, ...day.map((x) => x.end), 0].sort((a, b) => a - b);
  const start = starts.find((s) => s >= item.start && free(s)) ?? starts.find(free);
  if (start === undefined) return { error: 'no_room' };
  return [...day, { ...item, start, end: start + length }].sort((a, b) => a.start - b.start);
}
