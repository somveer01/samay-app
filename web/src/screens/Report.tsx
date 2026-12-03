import { rangeName } from '../../../server/src/slots.ts';
import { DateBar, LogTabs } from '../components/DateBar.tsx';
import { quadrant } from '../content/quadrant.ts';
import { pct } from '../format.ts';
import type { Pair } from '../i18n/strings.ts';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

export interface DayReport {
  logged: number;
  rated: number;
  matrix: { YY: number; YN: number; NY: number; NN: number };
  energy: { High: number; Medium: number; Low: number };
  productivity: { Productive: number; Neutral: number; 'Not Productive': number };
  best: [number, number] | null;
}

export function Report({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { p, t } = useSession();
  const { data, error, reload } = useApi<{ report: DayReport }>(`/report?date=${date}`);
  const r = data?.report;

  // Laid out like the module's U-I matrix: important on top, urgent on the right.
  const cells: { key: keyof DayReport['matrix']; axis: Pair; u: boolean; i: boolean }[] = [
    { key: 'NY', axis: ['Important, urgent nahi', 'Important, not urgent'], u: false, i: true },
    { key: 'YY', axis: ['Urgent + Important', 'Urgent + Important'], u: true, i: true },
    { key: 'NN', axis: ['Dono nahi', 'Neither'], u: false, i: false },
    { key: 'YN', axis: ['Urgent, important nahi', 'Urgent, not important'], u: true, i: false }
  ];

  const insight = (rep: DayReport): string => {
    const m = rep.matrix;
    if (m.NN >= 2) return p([`${m.NN} ghante na urgent the na important. Inhe band mat karo, yeh balanced life ka hissa hain; bas time limit lagao.`, `${m.NN} hours were neither urgent nor important. Don’t cut them out, they’re part of a balanced life; just put a limit on them.`]);
    if (m.YY > m.NY) return p(['Zyada time urgent kaamon mein gaya. Important kaam pehle se schedule karo taaki woh urgent na banein.', 'Most time went to urgent work. Schedule important tasks early so they don’t turn urgent.']);
    if (m.YN >= 2) return p(['Kai ghante urgent par kam important kaamon mein gaye. Dekho kya inhe delegate ya jaldi khatam kiya ja sakta hai.', 'Several hours went to urgent but less important work. See if it can be delegated or finished faster.']);
    return p(['Achha allocation hai. Important kaam ko pehle se schedule karte raho.', 'Good allocation. Keep scheduling important work in advance.']);
  };

  const bars = (title: Pair, rows: [Pair, number, string][]) => {
    const total = rows.reduce((s, x) => s + x[1], 0);
    return (
      <div className="card stack-sm">
        <div className="bold">{p(title)}</div>
        {rows.map(([label, n, color]) => {
          const v = pct(n, total);
          return (
            <div key={label[1]} className="bar-row">
              <span className="label">{p(label)}</span>
              <span className="bar"><span style={{ width: `${v}%`, background: color }} /></span>
              <span className="val">{v}%</span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="stack">
      <LogTabs current="report" date={date} />
      <DateBar date={date} onChange={onDate} />
      {!!error && !data && <div className="card row"><span className="grow error">{t('errNetwork')}</span><button className="btn" onClick={() => void reload()}>{t('retry')}</button></div>}
      {r && r.rated === 0 && (
        <div className="card stack-sm">
          <div className="bold">{p(['Is din ka report abhi khaali hai', 'No report for this day yet'])}</div>
          <div className="muted">{p(['Kuch ghante bharo aur har ek ko Urgent / Important batao. Report apne aap ban jayega.', 'Log a few hours and mark each urgent / important. The report builds itself.'])}</div>
          <a className="btn btn-dark" href={`#/log/${date}`}>{p(['Ghante bharo', 'Log hours'])}</a>
        </div>
      )}
      {r && r.rated > 0 && (
        <>
          <h2 className="h2">Urgent–Important Matrix</h2>
          <div className="grid2" style={{ gap: 8 }}>
            {cells.map((c) => {
              const q = quadrant(c.u, c.i);
              const n = r.matrix[c.key];
              return (
                <div key={c.key} style={{ borderRadius: 16, padding: 12, minHeight: 108, background: q.bg, color: q.fg }}>
                  <div className="small" style={{ fontWeight: 600 }}>{p(c.axis)}</div>
                  <div style={{ fontFamily: 'var(--display)', fontSize: 28, fontWeight: 700 }}>{pct(n, r.rated)}%</div>
                  <div className="bold">{p(q.name)}</div>
                  <div className="small">{n} {n === 1 ? p(['ghanta', 'hour']) : p(['ghante', 'hours'])}</div>
                </div>
              );
            })}
          </div>
          {bars(['Energy', 'Energy'], [[['High', 'High'], r.energy.High, 'var(--green)'], [['Medium', 'Medium'], r.energy.Medium, 'var(--blue)'], [['Low', 'Low'], r.energy.Low, 'var(--orange)']])}
          {bars(['Productivity', 'Productivity'], [[['Productive', 'Productive'], r.productivity.Productive, 'var(--green)'], [['Neutral', 'Neutral'], r.productivity.Neutral, 'var(--blue)'], [['Productive nahi', 'Not productive'], r.productivity['Not Productive'], 'var(--orange)']])}
          <div className="card-dark">
            <div className="accent">{p(['Aapke liye insight', 'Your insight'])}</div>
            <div>{insight(r)}</div>
            <div style={{ marginTop: 6 }}>
              {r.best
                ? <>{p(['Sabse productive time:', 'Most productive time:'])} <b>{rangeName(...r.best)}</b></>
                : p(['Productive time jaanne ke liye Energy aur Productivity bhi bharo.', 'Fill Energy and Productivity too to find your productive hours.'])}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
