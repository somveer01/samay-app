// Weekly progress, shared by the API and the browser-only build. Weeks run Monday to Sunday.
import { dayReport, type DayReport, type HourLog } from './report.ts';
import { slotsFor } from './slots.ts';

/** Everything saved for one day. */
export interface DaySource {
  rows: HourLog[];
  ends?: number[];
  tasks: number;
  tasksDone: number;
  focus: number;
  energy: number;
  techniques: number;
}

export interface DayProgress {
  date: string;
  /** Hours. */
  logged: number;
  productive: number;
  tasks: number;
  tasksDone: number;
  /** Minutes. */
  focus: number;
  /** Energy questions answered "yes", out of 12. */
  energy: number;
  techniques: number;
  /** Logged minutes per weekly-schedule goal. */
  goals: Record<number, number>;
}

export interface Totals {
  logged: number;
  productive: number;
  tasks: number;
  tasksDone: number;
  focus: number;
  goals: Record<number, number>;
  matrix: DayReport['matrix'];
  /** Days with any log, task done, focus, energy check or technique. */
  activeDays: number;
}

export interface WeekProgress {
  start: string;
  days: DayProgress[];
  total: Totals;
  /** The week before, over the same weekdays, so a half-done week compares fairly. */
  previous: Totals;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The Monday of the week that holds `date`. */
export function weekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return addDays(date, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
}

const round = (n: number) => Math.round(n * 100) / 100;

function summarise(dates: string[], read: (date: string) => DaySource): { days: DayProgress[]; total: Totals } {
  const total: Totals = { logged: 0, productive: 0, tasks: 0, tasksDone: 0, focus: 0, goals: {}, matrix: { YY: 0, YN: 0, NY: 0, NN: 0 }, activeDays: 0 };
  const days = dates.map((date) => {
    const src = read(date);
    const r = dayReport(src.rows, src.ends);
    const goals: Record<number, number> = {};
    const length = new Map(slotsFor(src.ends).map((s) => [s.hour, s.end - s.start]));
    for (const row of src.rows) {
      const goal = row.goal ?? -1;
      if (goal < 0 || !length.has(row.hour)) continue;
      goals[goal] = (goals[goal] ?? 0) + length.get(row.hour)!;
      total.goals[goal] = (total.goals[goal] ?? 0) + length.get(row.hour)!;
    }
    const day: DayProgress = {
      goals,
      date, logged: r.logged, productive: r.productivity.Productive,
      tasks: src.tasks, tasksDone: src.tasksDone, focus: src.focus, energy: src.energy, techniques: src.techniques
    };
    total.logged = round(total.logged + day.logged);
    total.productive = round(total.productive + day.productive);
    total.tasks += day.tasks;
    total.tasksDone += day.tasksDone;
    total.focus += day.focus;
    for (const k of ['YY', 'YN', 'NY', 'NN'] as const) total.matrix[k] = round(total.matrix[k] + r.matrix[k]);
    if (day.logged || day.tasksDone || day.focus || day.energy || day.techniques) total.activeDays++;
    return day;
  });
  return { days, total };
}

/** The week holding `date`; totals count up to and including `date`. */
export function weekProgress(date: string, read: (date: string) => DaySource): WeekProgress {
  const start = weekStart(date);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const sofar = dates.filter((d) => d <= date);
  const current = summarise(sofar, read);
  const blank = (d: string): DayProgress => ({ date: d, logged: 0, productive: 0, tasks: 0, tasksDone: 0, focus: 0, energy: 0, techniques: 0, goals: {} });
  return {
    start,
    days: [...current.days, ...dates.slice(sofar.length).map(blank)],
    total: current.total,
    previous: summarise(sofar.map((d) => addDays(d, -7)), read).total
  };
}
