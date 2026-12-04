import { useState } from 'react';
import { api } from '../api.ts';
import { DAYS, WEEK_SLOTS, weekCategories } from '../content/checks.ts';
import { pct } from '../format.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

interface Week { plan: number[][]; ideal: number[]; customized: { plan: boolean; ideal: boolean } }

export function WeekScreen() {
  const { p, t, role } = useSession();
  const { confirm, toast } = useFeedback();
  const { data, setData, reload } = useApi<Week>('/week');
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [msg, setMsg] = useState('');
  const cats = weekCategories(role);

  if (!data) return <div className="muted">{t('loading')}</div>;

  const hours = cats.map(() => 0);
  data.plan.forEach((slots) => slots.forEach((c, i) => { hours[c] += WEEK_SLOTS[i].hours; }));
  const idealTotal = data.ideal.reduce((a, b) => a + b, 0);

  const send = async (path: string, body?: unknown, method: 'PUT' | 'POST' = 'PUT') => {
    setMsg('');
    try { setData(await api<Week>(path, method, body)); } catch { setMsg(t('saveFailed')); void reload(); }
  };

  const setCategory = (slot: number, category: number) => {
    const plan = data.plan.map((d, di) => (di === day ? d.map((v, si) => (si === slot ? category : v)) : d));
    setData({ ...data, plan });
    void send('/week/plan', { day, slot, category });
  };

  const setIdeal = (category: number, delta: number) => {
    const value = Math.max(0, Math.min(100, data.ideal[category] + delta));
    setData({ ...data, ideal: data.ideal.map((v, i) => (i === category ? value : v)) });
    void send('/week/ideal', { category, pct: value });
  };

  return (
    <div className="stack">
      <div className="row" style={{ gap: 4 }} role="group" aria-label={p(['Din chuno', 'Pick a day'])}>
        {DAYS.map((d, i) => (
          <button key={i} type="button" className="chip" style={{ flex: 1, minWidth: 0, padding: 0, fontSize: 12 }} aria-pressed={day === i} onClick={() => setDay(i)}>{p(d)}</button>
        ))}
      </div>
      <div className="muted">{p(['Har time block ke liye category chuno. Hafte ka hisaab neeche apne aap banta hai.', 'Pick a category for each block. The weekly split below updates itself.'])}</div>
      <div className="stack-sm">
        {WEEK_SLOTS.map((slot, i) => (
          <label key={i} className="card card-tight row" style={{ gap: 10 }}>
            <span style={{ width: 78, flex: 'none', fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>{slot.label}</span>
            <select className="input grow" style={{ minHeight: 44, fontWeight: 600 }} value={data.plan[day][i]} onChange={(e) => setCategory(i, Number(e.target.value))}
              aria-label={`${p(DAYS[day])} ${slot.label}`}>
              {cats.map((c, ci) => <option key={ci} value={ci}>{p(c)}</option>)}
            </select>
            <span className="small muted">{slot.hours}h</span>
          </label>
        ))}
      </div>

      <div className="card stack-sm">
        <div className="bold">{p(['Hafte ka hisaab: asli vs ideal', 'Your week: actual vs ideal'])}</div>
        {cats.map((c, i) => {
          const actual = pct(hours[i], 168);
          return (
            <div key={i} className="row" style={{ borderTop: '1px solid #efebe2', paddingTop: 6 }}>
              <div className="grow">
                <div className="spread" style={{ fontSize: 13 }}><span style={{ fontWeight: 600 }}>{p(c)}</span><span>{actual}% / {data.ideal[i]}%</span></div>
                <div className="progress" style={{ height: 8 }}><span style={{ width: `${actual}%`, background: 'var(--blue)' }} /></div>
                <div style={{ height: 4, marginTop: 2, width: `${data.ideal[i]}%`, background: 'var(--orange)', borderRadius: 2 }} />
              </div>
              <button type="button" className="icon-btn" aria-label={`${p(c)}: ${p(['ideal kam karo', 'decrease ideal'])}`} onClick={() => setIdeal(i, -5)}>−</button>
              <button type="button" className="icon-btn" aria-label={`${p(c)}: ${p(['ideal badhao', 'increase ideal'])}`} onClick={() => setIdeal(i, 5)}>+</button>
            </div>
          );
        })}
        <div className="small" style={{ color: idealTotal === 100 ? 'var(--muted)' : 'var(--danger)', fontWeight: idealTotal === 100 ? 400 : 700 }}>
          {p(['Neela = asli time, narangi = ideal. Ideal total:', 'Blue = actual, orange = ideal. Ideal total:'])} {idealTotal}%
          {idealTotal !== 100 && p([' (100% hona chahiye)', ' (should be 100%)'])}
        </div>
      </div>
      {msg && <div role="alert" className="error">{msg}</div>}
      <div className="muted small">{p(['Ek hafte baad dekho ki distribution sahi lag raha hai ya nahi, aur agle hafte ka schedule badlo.', 'After a week, check whether the split works for you and adjust next week’s schedule.'])}</div>
      {(data.customized.plan || data.customized.ideal) && (
        <button type="button" className="btn btn-ghost" style={{ color: 'var(--blue)' }} onClick={() => void confirm({ title: p(['Default schedule par wapas jaayein?', 'Reset to the default schedule?']), body: p(['Aapke badle hue blocks aur ideal % hat jayenge.', 'Your edited blocks and ideal percentages will be removed.']), confirmLabel: p(['Haan, reset', 'Reset']), danger: true })
          .then(async (ok) => { if (ok) { await send('/week/reset', undefined, 'POST'); toast(p(['Default schedule wapas aa gaya', 'Default schedule restored'])); } })}>
          {p(['Default schedule par wapas jao', 'Reset to the default schedule'])}
        </button>
      )}
    </div>
  );
}
