// Time slots of a logged day, shared by the API and the browser-only build.
// Times are minutes from the day's midnight; the logging day runs 4 am → 4 am next day, so
// values go up to 28 * 60. A slot keeps its identity (`hour`, the log row key) when its
// times move. A schedule is the list of the 24 slot end times.

export const DAY_START = 4 * 60;
export const DAY_END = DAY_START + 24 * 60;
export const MIN_SLOT = 5;
export const MAX_SLOT = 12 * 60;

export interface Slot {
  hour: number;
  start: number;
  end: number;
}

export const hourAt = (index: number) => (index + 4) % 24;

export const defaultEnds = (): number[] => Array.from({ length: 24 }, (_, i) => DAY_START + 60 * (i + 1));

/** The slots that fit in the day. Longer slots push the last ones out; if shorter slots leave
 *  time over, the final slot stretches to 4 am. */
export function slotsFor(ends: number[] = defaultEnds()): Slot[] {
  const out: Slot[] = [];
  for (let i = 0; i < 24; i++) {
    const start = i ? ends[i - 1] : DAY_START;
    if (start >= DAY_END) break;
    out.push({ hour: hourAt(i), start, end: i === 23 ? DAY_END : Math.min(ends[i], DAY_END) });
  }
  return out;
}

export type TimeError = 'bad_time' | 'would_hide';

/** Move the end of one slot; every later slot becomes one hour long from there.
 *  Refused if it would push an hour that already has a log out of the day. */
export function setSlotEnd(ends: number[] | undefined, hour: number, end: number, filled: number[]): { ends: number[] } | { error: TimeError } {
  const current = ends ?? defaultEnds();
  const index = (hour + 20) % 24;
  const slot = slotsFor(current).find((s) => s.hour === hour);
  if (!slot || index === 23 || !Number.isInteger(end) || end - slot.start < MIN_SLOT || end - slot.start > MAX_SLOT || end > DAY_END) return { error: 'bad_time' };
  const next = current.map((e, i) => (i < index ? e : end + 60 * (i - index)));
  const visible = new Set(slotsFor(next).map((s) => s.hour));
  return filled.every((h) => visible.has(h)) ? { ends: next } : { error: 'would_hide' };
}

/** A day without its own schedule uses the latest one saved on an earlier day. */
export function scheduleOn(times: Record<string, number[]>, date: string): number[] | undefined {
  const day = Object.keys(times).filter((d) => d <= date).sort().pop();
  return day ? times[day] : undefined;
}

/** Hours logged on any day a schedule saved on `date` would apply to: that day and the later
 *  ones, up to the next day that has its own times. None of them may be pushed out of view. */
export function hoursUsing(times: string[], logs: [date: string, hour: number][], date: string): number[] {
  const next = times.filter((d) => d > date).sort()[0];
  return logs.filter(([d]) => d >= date && (!next || d < next)).map(([, hour]) => hour);
}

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

/** 240 → '4am', 330 → '5:30am'. */
export function timeName(at: number): string {
  const h = Math.floor(at / 60) % 24;
  const min = at % 60;
  return `${h % 12 === 0 ? 12 : h % 12}${min ? `:${pad(min)}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

export const rangeName = (start: number, end: number) => `${timeName(start)}-${timeName(end)}`;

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
