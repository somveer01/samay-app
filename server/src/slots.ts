// Time slots of a logged day, shared by the API and the browser-only build.
// Times are minutes from midnight; the logging day is the calendar day, 12 am to 12 am.
// A slot keeps its identity (`hour`, the log row key) when its times move. A schedule is the list of the 24 slot end times.
// A filled slot's times never change on their own. An empty slot squeezed to no length is not shown.

export const DAY_START = 0;
export const DAY_END = DAY_START + 24 * 60;
export const MIN_SLOT = 5;
export const MAX_SLOT = 12 * 60;

export interface Slot {
  hour: number;
  start: number;
  end: number;
}

export const defaultEnds = (): number[] => Array.from({ length: 24 }, (_, i) => DAY_START + 60 * (i + 1));

/** Times saved while the day began at 4 am: that list ran from hour 4 round to hour 3. Slots
 *  from 4 am to midnight keep their times; midnight to 4 am becomes plain one-hour slots. */
export const fromFourAm = (old: number[]): number[] =>
  defaultEnds().map((end, hour) => (hour < 4 ? end : Math.min(old[hour - 4], DAY_END)));

/** The slots that fit in the day. Longer slots push the last ones out; if shorter slots leave
 *  time over, the final slot stretches to midnight. */
export function slotsFor(ends: number[] = defaultEnds()): Slot[] {
  const out: Slot[] = [];
  for (let i = 0; i < 24; i++) {
    const start = i ? ends[i - 1] : DAY_START;
    if (start >= DAY_END) break;
    const end = i === 23 ? DAY_END : Math.min(ends[i], DAY_END);
    if (end > start) out.push({ hour: i, start, end });
  }
  return out;
}

/** Share the time from `from` to `to` among the empty slots [first, last): one hour each, the
 *  last one taking what is left. */
function fill(ends: number[], first: number, last: number, from: number, to: number) {
  for (let i = first; i < last; i++) ends[i] = i === last - 1 ? to : Math.min(from + 60 * (i - first + 1), to);
}

export type TimeError = 'bad_time' | 'moves_next' | 'overlaps';

/** Move the end of one slot. Empty slots after it are laid out again, filled ones stay put.
 *  Only the next filled slot's start may have to move, and only when `move` says the user agreed. */
export function setSlotEnd(ends: number[] | undefined, hour: number, end: number, filled: number[], move = false): { ends: number[] } | { error: TimeError } {
  const current = ends ?? defaultEnds();
  const slot = slotsFor(current).find((s) => s.hour === hour);
  if (!slot || hour === 23 || !Number.isInteger(end) || end - slot.start < MIN_SLOT || end - slot.start > MAX_SLOT || end > DAY_END) return { error: 'bad_time' };
  const next = current.slice();
  next[hour] = end;
  const kept = slotsFor(current).find((s) => s.hour > hour && filled.includes(s.hour));
  if (!kept) {
    for (let i = hour + 1; i < 24; i++) next[i] = end + 60 * (i - hour);
  } else if (end !== kept.start && (end > kept.start || kept.hour === hour + 1)) {
    if (kept.end - end < MIN_SLOT) return { error: 'overlaps' };
    if (!move) return { error: 'moves_next' };
    for (let i = hour + 1; i < kept.hour; i++) next[i] = end;
  } else {
    fill(next, hour + 1, kept.hour, end, kept.start);
  }
  return { ends: next };
}

/** Back to one-hour slots wherever nothing is filled in. */
export function resetEmpty(ends: number[] | undefined, filled: number[]): number[] {
  const next = defaultEnds();
  let i = 0;
  let from = DAY_START;
  for (const slot of slotsFor(ends).filter((s) => filled.includes(s.hour))) {
    fill(next, i, slot.hour, from, slot.start);
    next[slot.hour] = slot.end;
    i = slot.hour + 1;
    from = slot.end;
  }
  for (; i < 24; i++) next[i] = from += 60;
  return next;
}

/** A day without its own schedule uses the latest one saved on an earlier day. */
export function scheduleOn(times: Record<string, number[]>, date: string): number[] | undefined {
  const day = Object.keys(times).filter((d) => d <= date).sort().pop();
  return day ? times[day] : undefined;
}

/** Later days with a log that still borrow their times. Their times are saved for them before
 *  an earlier day changes, so a day that has been filled in never moves. */
export const daysToPin = (own: string[], logged: string[], date: string): string[] =>
  [...new Set(logged)].filter((d) => d > date && !own.includes(d));

/** 'HH:MM' from a time input → the first such moment after `after`. */
export function parseClock(value: string, after: number): number | null {
  const m = /^(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  let at = Number(m[1]) * 60 + Number(m[2]);
  while (at <= after) at += 24 * 60;
  return at;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Value for a time input. */
export const toClock = (at: number) => `${pad(Math.floor(at / 60) % 24)}:${pad(at % 60)}`;

/** 0 → '12am', 330 → '5:30am', 1440 → '12am'. */
export function timeName(at: number): string {
  const h = Math.floor(at / 60) % 24;
  const min = at % 60;
  return `${h % 12 === 0 ? 12 : h % 12}${min ? `:${pad(min)}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

export const rangeName = (start: number, end: number) => `${timeName(start)}-${timeName(end)}`;

/** 150 → '2 ghante 30 min' / '2 hr 30 min'; 60 → '1 ghanta'; 45 → '45 min'. */
export function durationName(minutes: number, lang: 'hi' | 'en'): string {
  const h = Math.floor(minutes / 60);
  const min = minutes % 60;
  const hours = lang === 'en' ? `${h} hr` : `${h} ${h === 1 ? 'ghanta' : 'ghante'}`;
  return [h ? hours : '', min || !h ? `${min} min` : ''].filter(Boolean).join(' ');
}

/** Longest stretch after joining intervals that touch or overlap. Ties keep the earliest. */
export function longestSpan(intervals: [number, number][]): [number, number] | null {
  let best: [number, number] | null = null;
  let cur: [number, number] | null = null;
  for (const [s, e] of [...intervals].sort((a, b) => a[0] - b[0])) {
    if (cur && s <= cur[1]) cur[1] = Math.max(cur[1], e);
    else cur = [s, e];
    if (!best || cur[1] - cur[0] > best[1] - best[0]) best = [cur[0], cur[1]];
  }
  return best;
}
