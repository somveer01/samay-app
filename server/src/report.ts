// Activities 1 + 2 + 10 formulas, done in code instead of COUNTIF.

export interface HourLog {
  hour: number;
  task: string;
  urgent: '' | 'Y' | 'N';
  important: '' | 'Y' | 'N';
  energy: '' | 'High' | 'Medium' | 'Low';
  productivity: '' | 'Productive' | 'Neutral' | 'Not Productive';
}

export interface DayReport {
  logged: number;
  /** Hours with both urgent and important answered; the matrix is over these. */
  rated: number;
  matrix: { YY: number; YN: number; NY: number; NN: number };
  energy: { High: number; Medium: number; Low: number };
  productivity: { Productive: number; Neutral: number; 'Not Productive': number };
  /** Hours marked High energy AND Productive. */
  peakHours: number[];
  best: [number, number] | null;
}

/** Longest run of consecutive hours → [start, endExclusive]. Ties keep the earliest. */
export function longestRun(hours: number[]): [number, number] | null {
  const sorted = [...new Set(hours)].sort((a, b) => a - b);
  let best: [number, number] | null = null;
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    const run: [number, number] = [sorted[i], sorted[j] + 1];
    if (!best || run[1] - run[0] > best[1] - best[0]) best = run;
    i = j + 1;
  }
  return best;
}

export function dayReport(rows: HourLog[]): DayReport {
  const rated = rows.filter((r) => r.urgent && r.important);
  const matrix = { YY: 0, YN: 0, NY: 0, NN: 0 };
  for (const r of rated) matrix[`${r.urgent}${r.important}` as keyof typeof matrix]++;

  const energy = { High: 0, Medium: 0, Low: 0 };
  const productivity = { Productive: 0, Neutral: 0, 'Not Productive': 0 };
  for (const r of rows) {
    if (r.energy) energy[r.energy]++;
    if (r.productivity) productivity[r.productivity]++;
  }
  const peakHours = rows.filter((r) => r.energy === 'High' && r.productivity === 'Productive').map((r) => r.hour);
  return {
    logged: rows.filter((r) => r.task || r.urgent || r.important || r.energy || r.productivity).length,
    rated: rated.length,
    matrix,
    energy,
    productivity,
    peakHours,
    best: longestRun(peakHours)
  };
}
