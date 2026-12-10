// Activities 1 + 2 + 10 formulas, done in code instead of COUNTIF.
import { longestSpan, slotsFor } from './slots.ts';

export interface HourLog {
  hour: number;
  task: string;
  urgent: '' | 'Y' | 'N';
  important: '' | 'Y' | 'N';
  energy: '' | 'High' | 'Medium' | 'Low';
  productivity: '' | 'Productive' | 'Neutral' | 'Not Productive';
  /** Weekly-schedule goal this time went to (index into the goal list); -1 or absent for none. */
  goal?: number;
}

/** All amounts are in hours, weighted by each slot's length. */
export interface DayReport {
  logged: number;
  /** Hours with both urgent and important answered; the matrix is over these. */
  rated: number;
  matrix: { YY: number; YN: number; NY: number; NN: number };
  energy: { High: number; Medium: number; Low: number };
  productivity: { Productive: number; Neutral: number; 'Not Productive': number };
  /** Longest High energy + Productive stretch, as [start, end] minutes. */
  best: [number, number] | null;
}

const isPeak = (r: HourLog) => r.energy === 'High' && r.productivity === 'Productive';

/** [start, end] minutes of each peak slot of one day. */
export function peakIntervals(rows: HourLog[], ends?: number[]): [number, number][] {
  const peak = new Set(rows.filter(isPeak).map((r) => r.hour));
  return slotsFor(ends).filter((s) => peak.has(s.hour)).map((s) => [s.start, s.end]);
}

export function dayReport(rows: HourLog[], ends?: number[]): DayReport {
  const minutes = new Map(slotsFor(ends).map((s) => [s.hour, s.end - s.start]));
  const shown = rows.filter((r) => minutes.has(r.hour));
  const hours = (list: HourLog[]) => Math.round((list.reduce((n, r) => n + minutes.get(r.hour)!, 0) / 60) * 100) / 100;
  const rated = shown.filter((r) => r.urgent && r.important);
  const cell = (u: string, i: string) => hours(rated.filter((r) => r.urgent === u && r.important === i));
  const energy = (v: HourLog['energy']) => hours(shown.filter((r) => r.energy === v));
  const productivity = (v: HourLog['productivity']) => hours(shown.filter((r) => r.productivity === v));
  return {
    logged: hours(shown.filter((r) => r.task || r.urgent || r.important || r.energy || r.productivity || (r.goal ?? -1) >= 0)),
    rated: hours(rated),
    matrix: { YY: cell('Y', 'Y'), YN: cell('Y', 'N'), NY: cell('N', 'Y'), NN: cell('N', 'N') },
    energy: { High: energy('High'), Medium: energy('Medium'), Low: energy('Low') },
    productivity: { Productive: productivity('Productive'), Neutral: productivity('Neutral'), 'Not Productive': productivity('Not Productive') },
    best: longestSpan(peakIntervals(rows, ends))
  };
}
