import { today } from '../api.ts';
import { dayLabel, shiftDate } from '../format.ts';
import { useSession } from '../session.tsx';
import { Icon } from './Icon.tsx';

/** Previous / next day switcher. Days after `max` (today unless given) are not allowed. */
export function DateBar({ date, onChange, max }: { date: string; onChange: (d: string) => void; max?: string }) {
  const { lang, p } = useSession();
  const atEnd = date >= (max ?? today());
  return (
    <div className="row" style={{ justifyContent: 'space-between' }}>
      <button type="button" className="icon-btn" aria-label={p(['Pichhla din', 'Previous day'])} onClick={() => onChange(shiftDate(date, -1))}>
        <Icon name="chevronLeft" />
      </button>
      <div className="bold" aria-live="polite">{dayLabel(date, lang)}</div>
      <button type="button" className="icon-btn" aria-label={p(['Agla din', 'Next day'])} disabled={atEnd} style={{ opacity: atEnd ? 0.35 : 1 }} onClick={() => onChange(shiftDate(date, 1))}>
        <Icon name="chevronRight" />
      </button>
    </div>
  );
}

/** Seg switch between the hour log, the day's report and the week, keeping the chosen day. */
export function LogTabs({ current, date }: { current: 'plan' | 'log' | 'report' | 'progress'; date: string }) {
  const { p } = useSession();
  return (
    <div className="seg" role="group" aria-label={p(['Log ya report', 'Log or report'])}>
      <button type="button" aria-pressed={current === 'plan'} onClick={() => (window.location.hash = `/plan/${date}`)}>{p(['Plan', 'Plan'])}</button>
      <button type="button" aria-pressed={current === 'log'} onClick={() => (window.location.hash = `/log/${date}`)}>{p(['Ghante bharo', 'Log hours'])}</button>
      <button type="button" aria-pressed={current === 'report'} onClick={() => (window.location.hash = `/report/${date}`)}>{p(['Din report', 'Day report'])}</button>
      <button type="button" aria-pressed={current === 'progress'} onClick={() => (window.location.hash = `/progress/${date}`)}>{p(['Hafta', 'Week'])}</button>
    </div>
  );
}
