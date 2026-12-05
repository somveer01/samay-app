import { addDays, weekStart, type DayProgress, type Totals, type WeekProgress } from '../../../server/src/progress.ts';
import { today } from '../api.ts';
import { LogTabs } from '../components/DateBar.tsx';
import { Icon } from '../components/Icon.tsx';
import { DAYS } from '../content/checks.ts';
import { quadrant } from '../content/quadrant.ts';
import type { Pair } from '../i18n/strings.ts';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

/** 7.5 → '7h 30m'. */
const hm = (minutes: number) => {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  return h ? (m % 60 ? `${h}h ${m % 60}m` : `${h}h`) : `${m}m`;
};

const shortDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const HABITS: { label: Pair; done: (d: DayProgress) => boolean }[] = [
  { label: ['Time log', 'Time log'], done: (d) => d.logged > 0 },
  { label: ['Task poora', 'Task done'], done: (d) => d.tasksDone > 0 },
  { label: ['Focus', 'Focus'], done: (d) => d.focus > 0 },
  { label: ['Energy check', 'Energy check'], done: (d) => d.energy > 0 },
  { label: ['Technique', 'Technique'], done: (d) => d.techniques > 0 }
];

const MATRIX: { key: keyof Totals['matrix']; u: boolean; i: boolean }[] = [
  { key: 'YY', u: true, i: true },
  { key: 'NY', u: false, i: true },
  { key: 'YN', u: true, i: false },
  { key: 'NN', u: false, i: false }
];

export function Progress({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { p, t } = useSession();
  const start = weekStart(date);
  const sunday = addDays(start, 6);
  // A finished week counts in full, the running one up to today.
  const upto = sunday < today() ? sunday : today();
  const thisWeek = start === weekStart(today());
  const { data, error, reload } = useApi<WeekProgress>(`/report/week?date=${upto}`);
  // Ignore the previous week's answer while the new one loads.
  const w = data?.start === start ? data : null;

  const move = (days: number) => {
    const end = addDays(start, days + 6);
    onDate(end < today() ? end : today());
  };

  const tiles = (now: Totals, before: Totals): { label: Pair; value: string; diff: number; show: (n: number) => string }[] => [
    { label: ['Log kiya', 'Logged'], value: hm(now.logged * 60), diff: (now.logged - before.logged) * 60, show: hm },
    { label: ['Productive', 'Productive'], value: hm(now.productive * 60), diff: (now.productive - before.productive) * 60, show: hm },
    { label: ['Task poore', 'Tasks done'], value: `${now.tasksDone} / ${now.tasks}`, diff: now.tasksDone - before.tasksDone, show: String },
    { label: ['Focus time', 'Focus time'], value: hm(now.focus), diff: now.focus - before.focus, show: hm }
  ];

  const peak = w ? Math.max(1, ...w.days.map((d) => d.logged)) : 1;
  const best = w?.days.reduce<DayProgress | null>((top, d) => (d.productive > (top?.productive ?? 0) ? d : top), null);

  return (
    <div className="stack">
      <LogTabs current="progress" date={date} />
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="icon-btn" aria-label={p(['Pichhla hafta', 'Previous week'])} onClick={() => move(-7)}><Icon name="chevronLeft" /></button>
        <div style={{ textAlign: 'center' }} aria-live="polite">
          <div className="bold">{thisWeek ? p(['Is hafte', 'This week']) : start === addDays(weekStart(today()), -7) ? p(['Pichhla hafta', 'Last week']) : p(['Hafta', 'Week'])}</div>
          <div className="muted small">{shortDate(start)} – {shortDate(sunday)}</div>
        </div>
        <button type="button" className="icon-btn" aria-label={p(['Agla hafta', 'Next week'])} disabled={thisWeek} style={{ opacity: thisWeek ? 0.35 : 1 }} onClick={() => move(7)}><Icon name="chevronRight" /></button>
      </div>

      {!!error && !w && <div className="card row"><span className="grow error">{t('errNetwork')}</span><button className="btn" onClick={() => void reload()}>{t('retry')}</button></div>}

      {w && (
        <>
          <div className="grid2">
            {tiles(w.total, w.previous).map((x) => (
              <div key={x.label[1]} className="card stat">
                <div className="muted small">{p(x.label)}</div>
                <div className="stat-value">{x.value}</div>
                <div className={`stat-diff${x.diff > 0 ? ' up' : x.diff < 0 ? ' down' : ''}`}>
                  {x.diff ? `${x.diff > 0 ? '▲' : '▼'} ${x.show(Math.abs(x.diff))}` : p(['barabar', 'same'])}
                </div>
              </div>
            ))}
          </div>
          <div className="muted small" style={{ marginTop: -8 }}>
            {thisWeek ? p(['▲▼ pichhle hafte ke inhi dino se tulna.', '▲▼ compared with the same days last week.']) : p(['▲▼ usse pichhle hafte se tulna.', '▲▼ compared with the week before.'])}
          </div>

          <div className="card stack-sm">
            <div className="bold">{p(['Din-wise ghante', 'Hours by day'])}</div>
            <div className="week-chart">
              {w.days.map((d, i) => (
                <a key={d.date} className="week-day" href={d.date <= today() ? `#/report/${d.date}` : undefined}
                  aria-label={`${p(DAYS[i])}: ${hm(d.logged * 60)} ${p(['log', 'logged'])}, ${hm(d.productive * 60)} productive`}>
                  <span className="week-value">{d.logged ? hm(d.logged * 60) : '–'}</span>
                  <span className="week-track">
                    <span className="week-rest" style={{ height: `${((d.logged - d.productive) / peak) * 100}%` }} />
                    <span className="week-good" style={{ height: `${(d.productive / peak) * 100}%` }} />
                  </span>
                  <span className="week-name">{p(DAYS[i])}</span>
                </a>
              ))}
            </div>
            <div className="row small muted" style={{ gap: 14 }}>
              <span><i className="key week-good" /> Productive</span>
              <span><i className="key week-rest" /> {p(['Baaki log', 'Other logged'])}</span>
            </div>
          </div>

          <div className="card stack-sm">
            <div className="bold">{p(['Roz ki aadatein', 'Daily habits'])}</div>
            <table className="habits">
              <thead>
                <tr><td />{DAYS.map((d, i) => <th key={i} scope="col">{p(d).charAt(0)}</th>)}</tr>
              </thead>
              <tbody>
                {HABITS.map((h) => (
                  <tr key={h.label[1]}>
                    <th scope="row">{p(h.label)}</th>
                    {w.days.map((d) => {
                      const on = h.done(d);
                      return <td key={d.date}><span className={`dot${on ? ' on' : ''}`} role="img" aria-label={on ? p(['hua', 'done']) : p(['nahi hua', 'not done'])}>{on ? '✓' : ''}</span></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card stack-sm">
            <div className="bold">Urgent–Important ({p(['poore hafte', 'whole week'])})</div>
            <div className="grid2" style={{ gap: 8 }}>
              {MATRIX.map((c) => {
                const q = quadrant(c.u, c.i);
                return (
                  <div key={c.key} style={{ borderRadius: 12, padding: '8px 10px', background: q.bg, color: q.fg }}>
                    <div className="small bold">{p(q.name)}</div>
                    <div className="stat-value" style={{ fontSize: 20 }}>{hm(w.total.matrix[c.key] * 60)}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card-dark">
            <div className="accent">{p(['Hafte ka saar', 'Week in short'])}</div>
            {w.total.activeDays === 0 ? (
              <div>{p(['Is hafte abhi koi data nahi hai. Time log bharna shuru karo, yeh page apne aap ban jayega.', 'No data for this week yet. Start your time log and this page fills itself.'])}</div>
            ) : (
              <>
                <div>{p([`${w.total.activeDays} din aapne kuch na kuch record kiya.`, `You recorded something on ${w.total.activeDays} ${w.total.activeDays === 1 ? 'day' : 'days'}.`])}</div>
                <div style={{ marginTop: 6 }}>
                  {best
                    ? <>{p(['Sabse productive din:', 'Most productive day:'])} <b>{p(DAYS[w.days.indexOf(best)])}, {shortDate(best.date)} ({hm(best.productive * 60)})</b></>
                    : p(['Log mein Productivity bhi bharo, tab sabse achha din pata chalega.', 'Mark productivity in your log to see your best day.'])}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
