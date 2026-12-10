import { useEffect, useState, type FormEvent } from 'react';
import { cleanPlan, compare, MIN_ITEM, NOTE_MAX, TASK_MAX, type ItemResult, type PlanItem } from '../../../server/src/dayplan.ts';
import { durationName, parseClock, rangeName, toClock } from '../../../server/src/slots.ts';
import { goalBlocks, type WeekView } from '../../../server/src/week.ts';
import { api, today } from '../api.ts';
import { DateBar, LogTabs } from '../components/DateBar.tsx';
import { DAYS, weekCategories } from '../content/checks.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';
import type { HourLog } from './Log.tsx';

/** How far ahead a day can be planned. */
export const PLAN_AHEAD = 30;

const hm = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
};

export function Plan({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { p, t, lang, role } = useSession();
  const { confirm, toast } = useFeedback();
  const plan = useApi<{ date: string; items: PlanItem[] }>(`/plan?date=${date}`);
  const log = useApi<{ hours: HourLog[]; ends: number[] }>(`/logs?date=${date}`);
  const week = useApi<WeekView>('/week').data;
  const [editing, setEditing] = useState<number | null>(null);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [task, setTask] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  // Ignore the previous day's answer while the new one loads.
  const items = plan.data?.date === date ? plan.data.items : null;
  const passed = date <= today();
  const goals = week ? week.cats ?? weekCategories(role).map((c) => p(c)) : [];
  const weekday = (new Date(`${date}T00:00:00`).getDay() + 6) % 7;
  const result = items && passed && log.data && week ? compare(items, log.data.hours, log.data.ends, goals) : null;
  const total = (items ?? []).reduce((n, i) => n + i.end - i.start, 0);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const clear = () => { setEditing(null); setFrom(''); setTo(''); setTask(''); setNote(''); setError(''); };
  useEffect(clear, [date]);

  // The next item usually starts where the last one ended.
  const lastEnd = items?.length ? items[items.length - 1].end : 9 * 60;
  const suggested = lastEnd < 24 * 60 ? lastEnd : 9 * 60;
  const startValue = from || toClock(suggested);
  const start = parseClock(startValue, -1);
  const endValue = to || (start === null ? '' : toClock(Math.min(start + 60, 24 * 60)));
  const end = start === null ? null : parseClock(endValue, start);

  /** Returns true once saved. */
  const save = async (next: PlanItem[]): Promise<boolean> => {
    const checked = cleanPlan(next);
    if (!Array.isArray(checked)) {
      setError(checked.error === 'overlap'
        ? p(['Is time mein pehle se ek plan hai. Doosra time chuno ya use badlo.', 'Something is already planned in this time. Pick another time or change that one.'])
        : p([`Kaam ka naam likho aur khatam hone ka time shuru ke baad ka rakho (kam se kam ${MIN_ITEM} minute, raat 12 baje tak).`, `Name the task and end after the start (at least ${MIN_ITEM} minutes, no later than midnight).`]));
      return false;
    }
    setError('');
    try {
      plan.setData(await api<{ date: string; items: PlanItem[] }>('/plan', 'PUT', { date, items: checked }));
      return true;
    } catch {
      setError(t('saveFailed'));
      return false;
    }
  };

  /** Adds this weekday's scheduled goals wherever the plan is still free. */
  const fillFromSchedule = async () => {
    if (!items || !week) return;
    const added = goalBlocks(week.plan[weekday])
      .filter((b) => !items.some((x) => x.start < b.end && x.end > b.start))
      .map((b) => ({ start: b.start, end: b.end, task: goals[b.cat] }));
    if (!added.length) { toast(p(['Schedule se jodne ko kuch naya nahi hai', 'Nothing new to add from the schedule'])); return; }
    if (await save([...items, ...added])) toast(p([`${added.length} cheezein plan mein jud gayi`, `${added.length} added to the plan`]));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!items || start === null || end === null) return;
    const others = items.filter((_, i) => i !== editing);
    if (await save([...others, { start, end, task, note }])) {
      toast(editing === null ? p(['Plan mein jud gaya', 'Added to the plan']) : p(['Plan badal diya', 'Plan updated']));
      clear();
    }
  };

  const edit = (i: number) => {
    const item = items![i];
    setEditing(i); setFrom(toClock(item.start)); setTo(toClock(item.end)); setTask(item.task); setNote(item.note ?? ''); setError('');
    document.getElementById('plan-form')?.scrollIntoView({ block: 'center' });
  };

  const remove = async (i: number) => {
    const item = items![i];
    const ok = await confirm({
      title: p(['Plan se hatana hai?', 'Remove from the plan?']),
      body: `${rangeName(item.start, item.end)} · “${item.task}”`,
      confirmLabel: p(['Haan, hatao', 'Remove']),
      danger: true
    });
    if (ok && await save(items!.filter((_, k) => k !== i))) clear();
  };

  /** Edit an item and put the cursor in its detail box. */
  const addNote = (i: number) => {
    edit(i);
    document.getElementById('plan-note')?.focus({ preventScroll: true });
  };

  /** What happened to one planned item. */
  const verdict = (r: ItemResult): { text: string; color: string } => {
    const length = r.end - r.start;
    if (r.done >= length) return { text: p([`✓ Poora: ${hm(r.done)} kiya`, `✓ Done: ${hm(r.done)}`]), color: 'var(--green)' };
    if (r.done) return { text: p([`Thoda: ${hm(length)} mein se ${hm(r.done)} kiya`, `Partly: ${hm(r.done)} of ${hm(length)}`]), color: 'var(--orange-ink)' };
    if (date === today() && r.end > nowMin) return { text: p(['Abhi baaki hai', 'Still to come']), color: 'var(--muted)' };
    return { text: p(['✗ Nahi hua (log mein yeh naam nahi mila)', '✗ Not done (no log with this name)']), color: 'var(--danger)' };
  };

  return (
    <div className="stack">
      <LogTabs current="plan" date={date} />
      <div className="chip-row">
        <button type="button" className="chip" aria-pressed={date === today()} onClick={() => onDate(today())}>{p(['Aaj', 'Today'])}</button>
        <button type="button" className="chip" aria-pressed={date === today(1)} onClick={() => onDate(today(1))}>{p(['Aane wala kal', 'Tomorrow'])}</button>
      </div>
      <DateBar date={date} onChange={onDate} max={today(PLAN_AHEAD)} />

      {!!plan.error && !items && <div className="card row"><span className="grow error">{t('errNetwork')}</span><button className="btn" onClick={() => void plan.reload()}>{t('retry')}</button></div>}

      {result && result.items.length > 0 && (
        <div className="card-dark">
          <div className="accent">{p(['Plan vs asli', 'Plan vs actual'])}</div>
          <div className="stat-value">{Math.round((result.followed * 100) / result.planned)}%</div>
          <div>{p([`${hm(result.planned)} plan kiya tha, usme se ${hm(result.followed)} hua.`, `You planned ${hm(result.planned)} and did ${hm(result.followed)} of it.`])}</div>
        </div>
      )}
      {items && !passed && items.length > 0 && <div className="muted">{p([`${hm(total)} ka plan ban gaya. Us din log bharoge toh yahin comparison dikhega.`, `${hm(total)} planned. Fill the log that day and the comparison appears here.`])}</div>}
      {items && !items.length && <div className="muted">{p(['Is din ka koi plan nahi hai. Neeche se jodo: kab se kab tak, kya karoge.', 'Nothing planned for this day. Add below: from when to when, and what.'])}</div>}

      {items && week && (
        <div className="stack-sm" style={{ gap: 4 }}>
          <button type="button" className="btn btn-yellow" onClick={() => void fillFromSchedule()}>{p(['Weekly schedule se bharo', 'Fill from the weekly schedule'])}</button>
          <div className="muted small">{p([`${p(DAYS[weekday])} ke goals khaali time mein jud jayenge. Pehle se bana plan nahi badlega.`, `Adds ${p(DAYS[weekday])}’s goals into free time. What you already planned stays.`])}</div>
        </div>
      )}

      <div className="stack-sm">
        {(items ?? []).map((item, i) => {
          const r = result?.items[i];
          const v = r && verdict(r);
          return (
            <div key={`${item.start}-${item.task}`} className="card card-tight stack-sm" style={{ gap: 4 }}>
              <div className="row">
                <span className="slot-time">
                  <span className="slot-range">{rangeName(item.start, item.end)}</span>
                  <span className="slot-duration">{durationName(item.end - item.start, lang)}</span>
                </span>
                <span className="grow bold" style={{ overflowWrap: 'anywhere' }}>{item.task}</span>
                <button type="button" className="icon-btn" aria-label={`${item.task}: ${p(['badlo', 'edit'])}`} onClick={() => edit(i)}>✎</button>
                <button type="button" className="icon-btn" aria-label={`${item.task}: ${p(['hatao', 'remove'])}`} onClick={() => void remove(i)}>×</button>
              </div>
              {item.note
                ? <div className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.note}</div>
                : date >= today() && <button type="button" className="small bold" style={{ alignSelf: 'flex-start', border: 0, background: 'none', padding: '6px 0', color: 'var(--blue)' }} onClick={() => addNote(i)}>{p(['+ Exactly kya karoge, likho', '+ Add what exactly you’ll do'])}</button>}
              {r && v && (
                <>
                  <div className="small bold" style={{ color: v.color }}>{v.text}{r.done > 0 && r.onTime < r.done ? p([` · tay time par ${hm(r.onTime)}`, ` · ${hm(r.onTime)} at the planned time`]) : ''}</div>
                  {r.during.length > 0 && <div className="small muted">{p(['Is time par aapne:', 'In this time you did:'])} {r.during.map((d) => `${d.task} ${hm(d.minutes)}`).join(', ')}</div>}
                </>
              )}
            </div>
          );
        })}
      </div>

      {result && result.items.length > 0 && result.unplanned.length > 0 && (
        <div className="card stack-sm">
          <div className="bold">{p(['Bina plan ke kiya', 'Done without planning'])}</div>
          {result.unplanned.map((u) => <div key={u.task} className="spread"><span>{u.task}</span><span className="bold">{hm(u.minutes)}</span></div>)}
        </div>
      )}

      {items && (
        <form id="plan-form" className="card stack-sm" onSubmit={(e) => void submit(e)}>
          <div className="bold">{editing === null ? p(['Plan mein jodo', 'Add to the plan']) : p(['Plan badlo', 'Change the plan'])}</div>
          <div className="grid2" style={{ gap: 8 }}>
            <label className="small bold">{p(['Kab se', 'From'])}<input type="time" className="input" value={startValue} onChange={(e) => { setFrom(e.target.value); setError(''); }} /></label>
            <label className="small bold">{p(['Kab tak', 'To'])}<input type="time" className="input" value={endValue} onChange={(e) => { setTo(e.target.value); setError(''); }} /></label>
          </div>
          <label className="small bold">{p(['Kaam ya goal', 'Task or goal'])}
            <input className="input" list="plan-goals" maxLength={TASK_MAX} value={task} placeholder={p(['Jaise: Azure', 'e.g. Azure'])} aria-label={p(['Plan ka kaam', 'Planned task'])} onChange={(e) => { setTask(e.target.value); setError(''); }} />
          </label>
          <datalist id="plan-goals">{goals.map((g) => <option key={g} value={g} />)}</datalist>
          <label className="small bold">{p(['Exactly kya karoge? (zaroori nahi)', 'What exactly will you do? (optional)'])}
            <textarea id="plan-note" className="input" rows={3} maxLength={NOTE_MAX} style={{ padding: '10px 14px', resize: 'vertical' }} value={note}
              placeholder={p(['Jaise: Virtual Network ka chapter padhna aur 10 sawaal karna', 'e.g. Read the Virtual Network chapter and solve 10 questions'])} onChange={(e) => { setNote(e.target.value); setError(''); }} />
          </label>
          {error && <div role="alert" className="error">{error}</div>}
          <button className="btn btn-dark" disabled={!task.trim() || start === null || end === null}>{editing === null ? p(['Plan mein jodo', 'Add to the plan']) : p(['Badlav save karo', 'Save changes'])}</button>
          {editing !== null && <button type="button" className="btn" onClick={clear}>{p(['Rehne do', 'Cancel'])}</button>}
        </form>
      )}
      <div className="muted small">{p(['Log ka kaam tab gina jaata hai jab uska naam ya chuna hua goal plan se mile. Slot mein "Plan: …" button sabse aasaan hai.', 'Logged work counts when its name or chosen goal matches the plan. The "Plan: …" button in a slot is the easiest way.'])}</div>
    </div>
  );
}
