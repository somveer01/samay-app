// Browser-only backend for the GitHub Pages build: the same paths and responses as the
// server API, with everything saved in this device's localStorage. No account, no email.
import { cleanPlan, renameItems, type PlanItem } from '../../server/src/dayplan.ts';
import { weekProgress, type DaySource } from '../../server/src/progress.ts';
import { dayReport, peakIntervals, type HourLog } from '../../server/src/report.ts';
import { daysToPin, defaultEnds, fromFourAm, longestSpan, resetEmpty, scheduleOn, setSlotEnd } from '../../server/src/slots.ts';
import { cleanTopics, renameTopics, type Topic } from '../../server/src/topics.ts';
import { goalMoves, goalRenames, upgradePlan, weekChange, weekView, type Block, type WeekAction } from '../../server/src/week.ts';
import { ApiError, type User } from './api.ts';
import { shiftDate } from './format.ts';

interface Task { id: number; date: string; name: string; urgent: boolean; important: boolean; done: boolean }
interface Thought { id: number; text: string; type: number; action: number; createdAt: string }
type Goal = Record<'main' | 's' | 'm' | 'a' | 'r' | 't', string>;

export interface Store {
  user: User;
  nextId: number;
  tasks: Task[];
  logs: Record<string, HourLog[]>;
  /** Custom slot end times, from that day onwards. */
  slotEnds: Record<string, number[]>;
  thoughts: Thought[];
  sessions: { date: string; minutes: number }[];
  settings: { socialLimit: number; pomodoroMode: 'classic' | 'long' | null };
  goals: { primary: Goal | null; balance: Goal | null };
  /** What was planned for each day. */
  dayPlans: Record<string, PlanItem[]>;
  /** Topics to get through under each goal. */
  topics: Topic[];
  /** Goal names, once edited. */
  cats: string[] | null;
  plan: Block[][] | null;
  ideal: number[] | null;
  quiz: Record<string, 'Y' | 'N'>;
  energy: Record<string, string[]>;
  lessons: number[];
  techniques: Record<string, number[]>;
}

export const KEY = 'samay.data.v1';

export const empty = (): Store => ({
  user: { id: 1, email: '', name: '', role: 'student', lang: 'hi', onboarded: false },
  nextId: 1, tasks: [], logs: {}, slotEnds: {}, thoughts: [], sessions: [],
  settings: { socialLimit: 45, pomodoroMode: null },
  goals: { primary: null, balance: null }, dayPlans: {}, topics: [], cats: null, plan: null, ideal: null,
  quiz: {}, energy: {}, lessons: [], techniques: {}
});

/** The day used to run 4 am to 4 am, so a date's midnight–4 am rows happened on the next date. */
function moveNightRows(logs: Record<string, HourLog[]>): Record<string, HourLog[]> {
  const out: Record<string, HourLog[]> = {};
  for (const [date, rows] of Object.entries(logs)) {
    for (const row of rows) (out[row.hour < 4 ? shiftDate(date, 1) : date] ??= []).push(row);
  }
  for (const rows of Object.values(out)) rows.sort((x, y) => x.hour - y.hour);
  return out;
}

/** Brings data saved by an earlier version of the app up to date. */
export function upgrade(data: Partial<Store> & { times?: Record<string, number[]> }): Store {
  const { times, ...rest } = data;
  const store = { ...empty(), ...rest };
  // Weeks saved as a goal per fixed block get times.
  store.plan = upgradePlan(store.plan);
  // Only data from the 4 am versions lacks slotEnds, so this runs once.
  if (rest.slotEnds) return store;
  store.logs = moveNightRows(store.logs);
  if (times) store.slotEnds = Object.fromEntries(Object.entries(times).map(([day, ends]) => [day, fromFourAm(ends)]));
  return store;
}

export function load(): Store {
  const raw = localStorage.getItem(KEY);
  return raw ? upgrade(JSON.parse(raw) as Partial<Store>) : empty();
}

function daySource(s: Store, date: string): DaySource {
  const tasks = s.tasks.filter((t) => t.date === date);
  return {
    rows: s.logs[date] ?? [],
    ends: scheduleOn(s.slotEnds, date),
    tasks: tasks.length,
    tasksDone: tasks.filter((t) => t.done).length,
    focus: s.sessions.filter((x) => x.date === date).reduce((n, x) => n + x.minutes, 0),
    energy: s.energy[date]?.length ?? 0,
    techniques: s.techniques[date]?.length ?? 0
  };
}

const notFound = () => new ApiError(404, { error: 'not_found' });

/** True for dates in the `days`-long window that ends on `end`. */
const within = (date: string, end: string, days: number) => date <= end && date > shiftDate(end, -days);

const toggleIn = <T,>(list: T[], item: T, on: boolean) => (on ? [...new Set([...list, item])] : list.filter((x) => x !== item));

const week = (s: Store) => weekView({ cats: s.cats, plan: s.plan, ideal: s.ideal }, s.user.role);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function handle(s: Store, method: string, parts: string[], query: URLSearchParams, b: any): unknown {
  const [area, sub] = parts;
  const date = query.get('date') ?? '';
  const num = Number(sub);

  switch (area) {
    case 'me':
      if (method === 'PATCH') s.user = { ...s.user, ...b };
      return { user: s.user };

    case 'auth':
      return { ok: true };

    case 'tasks': {
      if (method === 'GET') return { tasks: s.tasks.filter((t) => t.date === date) };
      if (method === 'POST') {
        if (s.tasks.filter((t) => t.date === b.date).length >= 3) throw new ApiError(400, { error: 'rule_of_3' });
        const task: Task = { ...b, id: s.nextId++, done: false };
        s.tasks.push(task);
        return { task };
      }
      const task = s.tasks.find((t) => t.id === num);
      if (!task) throw notFound();
      if (method === 'DELETE') { s.tasks = s.tasks.filter((t) => t.id !== num); return { ok: true }; }
      Object.assign(task, b);
      return { task };
    }

    case 'logs': {
      if (method === 'GET') return { date, hours: s.logs[date] ?? [], ends: scheduleOn(s.slotEnds, date) ?? defaultEnds() };
      if (sub === 'times') {
        const current = scheduleOn(s.slotEnds, b.date);
        const filled = (s.logs[b.date] ?? []).map((r) => r.hour);
        let ends: number[];
        if (b.reset) {
          ends = resetEmpty(current, filled);
        } else {
          const result = setSlotEnd(current, b.hour, b.end, filled, b.move);
          if ('error' in result) throw new ApiError(400, { error: result.error });
          ends = result.ends;
        }
        const logged = Object.keys(s.logs).filter((d) => s.logs[d].length);
        const pinned = daysToPin(Object.keys(s.slotEnds), logged, b.date).map((d) => [d, scheduleOn(s.slotEnds, d) ?? defaultEnds()] as const);
        for (const [d, kept] of pinned) s.slotEnds[d] = kept;
        s.slotEnds[b.date] = ends;
        return { ends };
      }
      const { date: day, ...patch } = b;
      const rows = s.logs[day] ?? [];
      const next: HourLog = { task: '', urgent: '', important: '', energy: '', productivity: '', goal: -1, ...rows.find((r) => r.hour === num), ...patch, hour: num };
      const others = rows.filter((r) => r.hour !== num);
      const blank = !next.task && !next.urgent && !next.important && !next.energy && !next.productivity && next.goal! < 0;
      s.logs[day] = blank ? others : [...others, next].sort((x, y) => x.hour - y.hour);
      return { hour: blank ? null : next };
    }

    case 'report': {
      if (sub === 'week') return weekProgress(date, (d) => daySource(s, d));
      if (sub !== 'best') return { date, report: dayReport(s.logs[date] ?? [], scheduleOn(s.slotEnds, date)) };
      const days = Number(query.get('days') ?? 7);
      const peaks = Object.entries(s.logs)
        .filter(([d]) => within(d, date, days))
        .flatMap(([d, rows]) => peakIntervals(rows, scheduleOn(s.slotEnds, d)));
      return { days, best: longestSpan(peaks) };
    }

    case 'thoughts': {
      if (method === 'GET') {
        const counts = Array(7).fill(0) as number[];
        for (const t of s.thoughts) counts[t.type]++;
        return { thoughts: s.thoughts, counts };
      }
      if (method === 'POST') {
        const thought: Thought = { type: 2, action: 4, ...b, id: s.nextId++, createdAt: new Date().toISOString() };
        s.thoughts.unshift(thought);
        return { thought };
      }
      const thought = s.thoughts.find((t) => t.id === num);
      if (!thought) throw notFound();
      if (method === 'DELETE') { s.thoughts = s.thoughts.filter((t) => t.id !== num); return { ok: true }; }
      Object.assign(thought, b);
      return { thought };
    }

    case 'focus': {
      if (method === 'POST') { s.sessions.push({ date: b.date, minutes: b.minutes }); return { ok: true }; }
      const sum = (list: Store['sessions']) => ({ sessions: list.length, minutes: list.reduce((n, x) => n + x.minutes, 0) });
      return { today: sum(s.sessions.filter((x) => x.date === date)), week: sum(s.sessions.filter((x) => within(x.date, date, 7))) };
    }

    case 'settings':
      if (method === 'PATCH') s.settings = { ...s.settings, ...b };
      return { settings: s.settings };

    case 'goals': {
      if (method === 'GET') return { goals: s.goals };
      const kind = sub as keyof Store['goals'];
      const goal: Goal = { main: '', s: '', m: '', a: '', r: '', t: '', ...s.goals[kind], ...b };
      s.goals[kind] = goal;
      return { goal };
    }

    case 'plan': {
      if (method === 'GET') return { date, items: s.dayPlans[date] ?? [] };
      const items = cleanPlan(b.items);
      if (!Array.isArray(items)) throw new ApiError(400, { error: items.error });
      if (items.length) s.dayPlans[b.date] = items; else delete s.dayPlans[b.date];
      return { date: b.date, items };
    }

    case 'topics': {
      if (method === 'GET') return { topics: s.topics };
      const topics = cleanTopics(b.topics);
      if (!Array.isArray(topics)) throw new ApiError(400, { error: topics.error });
      s.topics = topics;
      return { topics };
    }

    case 'week': {
      if (method === 'GET') return week(s);
      const before = { cats: s.cats, plan: s.plan, ideal: s.ideal };
      const result = weekChange(before, s.user.role, sub as WeekAction, b);
      if ('error' in result) throw new ApiError(400, { error: result.error });
      Object.assign(s, result);
      const renames = goalRenames(before, sub as WeekAction, b);
      if (renames.length) {
        for (const [d, items] of Object.entries(s.dayPlans)) s.dayPlans[d] = renameItems(items, renames);
        s.topics = renameTopics(s.topics, renames);
      }
      const move = goalMoves(before, sub as WeekAction, b);
      if (move) {
        for (const [d, rows] of Object.entries(s.logs)) {
          s.logs[d] = rows.map((r) => ((r.goal ?? -1) < 0 ? r : { ...r, goal: move(r.goal!) }))
            .filter((r) => r.task || r.urgent || r.important || r.energy || r.productivity || (r.goal ?? -1) >= 0);
        }
      }
      return week(s);
    }

    case 'checks': {
      const id = Number(parts[2]);
      if (sub === 'quiz') {
        if (method === 'GET') return { answers: s.quiz };
        if (b.answer === null) delete s.quiz[id]; else s.quiz[id] = b.answer;
        return { ok: true };
      }
      if (sub === 'energy') {
        if (method === 'GET') {
          const trend = Object.entries(s.energy)
            .filter(([d, items]) => items.length && within(d, date, 7))
            .map(([d, items]) => ({ date: d, n: items.length }))
            .sort((x, y) => x.date.localeCompare(y.date));
          return { items: s.energy[date] ?? [], trend };
        }
        s.energy[b.date] = toggleIn(s.energy[b.date] ?? [], b.item as string, b.on);
        return { ok: true };
      }
      if (sub === 'lessons') {
        if (method === 'GET') return { read: [...s.lessons].sort((x, y) => x - y) };
        s.lessons = toggleIn(s.lessons, id, b.read);
        return { ok: true };
      }
      if (sub === 'techniques') {
        if (method === 'GET') {
          const daysThisWeek = Object.entries(s.techniques).filter(([d, list]) => list.length && within(d, date, 7)).length;
          return { done: s.techniques[date] ?? [], daysThisWeek };
        }
        s.techniques[b.date] = toggleIn(s.techniques[b.date] ?? [], b.technique as number, b.on);
        return { ok: true };
      }
      throw notFound();
    }

    default:
      throw notFound();
  }
}

export async function localApi<T>(path: string, method: string, body?: unknown): Promise<T> {
  const url = new URL(path, 'http://local');
  const store = load();
  const result = handle(store, method, url.pathname.split('/').filter(Boolean), url.searchParams, body);
  // A full or blocked storage throws here, so the screen shows "couldn't save".
  if (method !== 'GET') localStorage.setItem(KEY, JSON.stringify(store));
  // Hand out a copy, like a server response would be.
  return JSON.parse(JSON.stringify(result)) as T;
}
