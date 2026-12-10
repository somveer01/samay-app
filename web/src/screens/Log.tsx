import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultEnds, durationName, parseClock, rangeName, slotsFor, timeName, toClock, type Slot } from '../../../server/src/slots.ts';
import { sameName, type PlanItem } from '../../../server/src/dayplan.ts';
import { scheduledGoal, type WeekView } from '../../../server/src/week.ts';
import { api, ApiError } from '../api.ts';
import { DateBar, LogTabs } from '../components/DateBar.tsx';
import { weekCategories } from '../content/checks.ts';
import { quadrant } from '../content/quadrant.ts';
import type { Pair } from '../i18n/strings.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

export interface HourLog {
  hour: number;
  task: string;
  urgent: '' | 'Y' | 'N';
  important: '' | 'Y' | 'N';
  energy: '' | 'High' | 'Medium' | 'Low';
  productivity: '' | 'Productive' | 'Neutral' | 'Not Productive';
  /** Weekly-schedule goal, -1 or absent for none. */
  goal?: number;
}

interface Day { hours: HourLog[]; ends: number[] }

const EMPTY = (hour: number): HourLog => ({ hour, task: '', urgent: '', important: '', energy: '', productivity: '', goal: -1 });

const isFilled = (l: HourLog) => !!(l.task || l.urgent || l.important || l.energy || l.productivity || (l.goal ?? -1) >= 0);

type Field = 'urgent' | 'important' | 'energy' | 'productivity';
const GROUPS: { field: Field; title: Pair; options: [Pair, string][] }[] = [
  { field: 'urgent', title: ['Urgent?', 'Urgent?'], options: [[['Haan', 'Yes'], 'Y'], [['Nahi', 'No'], 'N']] },
  { field: 'important', title: ['Important?', 'Important?'], options: [[['Haan', 'Yes'], 'Y'], [['Nahi', 'No'], 'N']] },
  { field: 'energy', title: ['Energy', 'Energy'], options: [[['High', 'High'], 'High'], [['Medium', 'Medium'], 'Medium'], [['Low', 'Low'], 'Low']] },
  { field: 'productivity', title: ['Productivity', 'Productivity'], options: [[['Productive', 'Productive'], 'Productive'], [['Neutral', 'Neutral'], 'Neutral'], [['Nahi', 'Not'], 'Not Productive']] }
];

export function Log({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { p, t, role } = useSession();
  const { confirm, toast } = useFeedback();
  const week = useApi<WeekView>('/week').data;
  const goals = week ? week.cats ?? weekCategories(role).map((c) => p(c)) : [];
  const dayBlocks = week?.plan[(new Date(`${date}T00:00:00`).getDay() + 6) % 7] ?? [];
  const { data, setData, error, reload } = useApi<Day>(`/logs?date=${date}`);
  const planned = useApi<{ date: string; items: PlanItem[] }>(`/plan?date=${date}`).data;
  const [open, setOpen] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const byHour = new Map((data?.hours ?? []).map((h) => [h.hour, h]));
  // Wait for the saved times, so one-hour defaults never flash in their place.
  const slots = data ? slotsFor(data.ends) : [];
  const filled = slots.filter((s) => byHour.get(s.hour)?.urgent && byHour.get(s.hour)?.important).length;
  const custom = !!data && data.ends.some((e, i) => e !== defaultEnds()[i]);

  useEffect(() => { setOpen(null); setMsg(''); }, [date]);

  const save = async (hour: number, patch: Partial<HourLog>) => {
    if (!data) return;
    const next = { ...(byHour.get(hour) ?? EMPTY(hour)), ...patch };
    setData((prev) => prev && { ...prev, hours: [...prev.hours.filter((h) => h.hour !== hour), next].sort((a, b) => a.hour - b.hour) });
    setMsg('');
    try {
      await api(`/logs/${hour}`, 'PUT', { date, ...patch });
    } catch {
      setMsg(t('saveFailed'));
      void reload();
    }
  };

  /** Returns an error message, or '' once saved. */
  const saveTimes = async (body: { hour: number; end: number; move?: boolean } | { reset: true }): Promise<string> => {
    try {
      const r = await api<{ ends: number[] }>('/logs/times', 'PUT', { date, ...body });
      setData((prev) => prev && { ...prev, ends: r.ends });
      return '';
    } catch (err) {
      const code = err instanceof ApiError ? err.data.error : '';
      // A filled slot is in the way: say which, and change it only if the user agrees.
      const next = 'hour' in body ? slots.find((s) => { const l = byHour.get(s.hour); return s.hour > body.hour && l && isFilled(l); }) : undefined;
      if (next && 'hour' in body && (code === 'moves_next' || code === 'overlaps')) {
        const task = byHour.get(next.hour)?.task;
        const name = `${rangeName(next.start, next.end)}${task ? ` · “${task}”` : ''}`;
        if (code === 'overlaps') return p([`Aage ${name} bhara hua hai, yeh time usko poora dhak dega. Pehle us slot ka time badlo ya use mitao.`, `${name} is filled in and this time would cover all of it. Change or delete that slot first.`]);
        const ok = await confirm({
          title: p(['Agle bhare slot ka time badlein?', 'Change the next filled slot?']),
          body: p([`${name} ab ${rangeName(body.end, next.end)} ho jayega. Uska task aur jawab wahi rahenge.`, `${name} will become ${rangeName(body.end, next.end)}. Its task and answers stay.`]),
          confirmLabel: p(['Haan, badlo', 'Change it'])
        });
        return ok ? saveTimes({ ...body, move: true }) : '';
      }
      if (code === 'bad_time') return p(['Khatam hone ka time shuru hone ke baad ka rakho (kam se kam 5 minute, zyada se zyada 12 ghante, aur raat 12 baje tak).', 'The end must be after the start (5 minutes to 12 hours, and no later than midnight).']);
      return t('saveFailed');
    }
  };

  const resetTimes = async () => {
    const ok = await confirm({
      title: p(['Khaali slot reset karein?', 'Reset the empty slots?']),
      body: p(['Sirf khaali slot 1-1 ghante ke honge. Bhare hue slot ka time nahi badlega.', 'Only empty slots go back to one hour. Filled slots keep their times.']),
      confirmLabel: p(['Haan, reset', 'Reset'])
    });
    if (!ok) return;
    const failed = await saveTimes({ reset: true });
    setMsg(failed);
    if (!failed) toast(p(['Khaali slot reset ho gaye', 'Empty slots reset']));
  };

  return (
    <div className="stack">
      <LogTabs current="log" date={date} />
      <DateBar date={date} onChange={onDate} />
      <div className="stack-sm" style={{ gap: 6 }}>
        <div className="spread">
          <span className="muted">{p(['Slot par tap karke bharo ya time badlo.', 'Tap a slot to fill it or change its time.'])}</span>
          {data && <span className="small bold" style={{ flex: 'none' }}>{`${filled} / ${slots.length} ${p(['poore', 'done'])}`}</span>}
        </div>
        <div className="progress slot-progress" aria-hidden="true"><span style={{ width: `${slots.length ? (filled * 100) / slots.length : 0}%` }} /></div>
      </div>
      {!!error && !data && <div className="card row"><span className="grow error">{t('errNetwork')}</span><button className="btn" onClick={() => void reload()}>{t('retry')}</button></div>}
      {msg && <div role="alert" className="error">{msg}</div>}
      <div className="slot-list">
        {slots.map((slot, i) => (
          <SlotCard key={`${date}-${slot.hour}`} slot={slot} last={i === slots.length - 1} log={byHour.get(slot.hour) ?? EMPTY(slot.hour)} isOpen={open === slot.hour}
            goals={goals} suggested={scheduledGoal(dayBlocks, slot.start, slot.end)}
            planned={planned?.date === date ? planned.items.filter((x) => x.start < slot.end && x.end > slot.start) : []}
            onToggle={() => setOpen(open === slot.hour ? null : slot.hour)} onSave={(patch) => save(slot.hour, patch)}
            onEnd={(end) => saveTimes({ hour: slot.hour, end })} />
        ))}
      </div>
      {custom && (
        <button type="button" className="btn btn-ghost" style={{ color: 'var(--blue)' }} onClick={() => void resetTimes()}>
          {p(['Khaali slot 1-1 ghante ke karo', 'Reset empty slots to one hour'])}
        </button>
      )}
    </div>
  );
}

interface SlotProps {
  slot: Slot;
  /** The day's final slot always ends at midnight. */
  last: boolean;
  log: HourLog;
  /** What the day's plan has in this time. */
  planned: PlanItem[];
  goals: string[];
  /** The goal the weekly schedule has at this time, or -1. */
  suggested: number;
  isOpen: boolean;
  onToggle: () => void;
  onSave: (p: Partial<HourLog>) => void;
  onEnd: (end: number) => Promise<string>;
}

function SlotCard({ slot, last, log, planned, goals, suggested, isOpen, onToggle, onSave, onEnd }: SlotProps) {
  const { p, lang } = useSession();
  const { confirm, toast } = useFeedback();
  const [task, setTask] = useState(log.task);
  // Keep what is being typed (trailing spaces too) unless the saved text really differs.
  useEffect(() => setTask((cur) => (cur.trim() === log.task ? cur : log.task)), [log.task]);
  const rated = log.urgent && log.important;
  const q = rated ? quadrant(log.urgent === 'Y', log.important === 'Y') : null;
  const filled = isFilled(log);
  const goal = log.goal ?? -1;
  const goalName = goals[goal] ?? '';

  // Typed text saves by itself. Waiting for the field to lose focus lost edits on phones
  // when the app was closed or switched away from with the keyboard still open.
  const typed = useRef<string | null>(null);
  const timer = useRef(0);
  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (typed.current === null) return;
    const text = typed.current.trim();
    typed.current = null;
    saveRef.current({ task: text });
  }, []);
  const type = (value: string) => {
    setTask(value);
    typed.current = value;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 500);
  };
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flush);
      flush();
    };
  }, [flush]);

  const remove = async () => {
    const range = rangeName(slot.start, slot.end);
    const ok = await confirm({
      title: p(['Yeh log mitana hai?', 'Delete this log?']),
      body: p([`${range}${log.task ? ` · “${log.task}”` : ''} ka task aur uske saare jawab hat jayenge. Yeh wapas nahi aayega.`, `The task and answers for ${range}${log.task ? ` · “${log.task}”` : ''} will be removed. This can’t be undone.`]),
      confirmLabel: p(['Haan, mitao', 'Delete']),
      danger: true
    });
    if (!ok) return;
    window.clearTimeout(timer.current);
    typed.current = null;
    setTask('');
    onSave({ task: '', urgent: '', important: '', energy: '', productivity: '', goal: -1 });
    toast(p([`${range} ka log mita diya`, `Log for ${range} deleted`]));
  };

  return (
    <div className={`slot${filled ? ' slot-filled' : ''}${isOpen ? ' slot-open' : ''}`}>
      <button type="button" className="slot-head" aria-expanded={isOpen} onClick={onToggle}>
        {/* The stripe takes the matrix colour once both questions are answered. */}
        <span className="slot-stripe" aria-hidden="true" style={{ background: q?.bg ?? (filled ? 'var(--green)' : undefined) }} />
        <span className="slot-time">
          <span className="slot-range">{rangeName(slot.start, slot.end)}</span>
          <span className="slot-duration">{durationName(slot.end - slot.start, lang)}</span>
        </span>
        <span className="slot-task">
          {log.task || goalName || (planned.length ? `Plan: ${planned.map((x) => x.task).join(', ')}` : p(['Khaali', 'Empty']))}
          {log.task && goalName && <span className="slot-goal">{goalName}</span>}
        </span>
        {q ? <span className="tag slot-tag" style={{ background: q.bg, color: q.fg }}>{p(q.name)}</span>
          : <span className="slot-add" aria-hidden="true">{isOpen ? '−' : '+'}</span>}
      </button>
      {isOpen && (
        <div className="slot-body">
          {!last && <EndTime slot={slot} onEnd={onEnd} />}
          <input className="input" maxLength={120} placeholder={p(['Is time mein kya kiya?', 'What did you do in this slot?'])} aria-label={p(['Task', 'Task'])}
            value={task} onChange={(e) => type(e.target.value)} onBlur={flush} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          {planned.filter((x) => x.note).map((x) => (
            <div key={x.start} className="small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><b>{x.task}:</b> {x.note}</div>
          ))}
          {[...new Set(planned.map((x) => x.task))].filter((x) => x !== task.trim()).map((x) => (
            <button key={x} type="button" className="btn" onClick={() => {
              window.clearTimeout(timer.current); typed.current = null; setTask(x);
              // A plan item made from the schedule is named after its goal.
              const match = goals.findIndex((g) => sameName(g) === sameName(x));
              onSave(match < 0 ? { task: x } : { task: x, goal: match });
            }}>
              {`Plan: ${x}`}
            </button>
          ))}
          {goals.length > 0 && (
            <div className="slot-group">
              <label className="slot-label" htmlFor={`goal-${slot.hour}`}>Goal</label>
              <select id={`goal-${slot.hour}`} className="input" value={goal} onChange={(e) => onSave({ goal: Number(e.target.value) })}>
                <option value={-1}>{p(['— Goal chuno —', '— Pick a goal —'])}</option>
                {goals.map((g, i) => <option key={i} value={i}>{g}</option>)}
              </select>
            </div>
          )}
          {goal < 0 && goals[suggested] && (
            <button type="button" className="btn" onClick={() => onSave({ goal: suggested })}>{`Schedule: ${goals[suggested]}`}</button>
          )}
          {GROUPS.map((g) => (
            <div key={g.field} className="slot-group">
              <div className="slot-label">{p(g.title)}</div>
              <div className="chip-row">
                {g.options.map(([label, value]) => {
                  const on = log[g.field] === value;
                  return (
                    <button key={value} type="button" className="chip" aria-pressed={on} onClick={() => onSave({ [g.field]: on ? '' : value } as Partial<HourLog>)}>
                      {p(label)}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="small muted">{p(['Badlav apne aap save hote hain.', 'Changes save by themselves.'])}</div>
          <div className="chip-row" style={{ gap: 8 }}>
            {filled && <button type="button" className="btn btn-danger" onClick={() => void remove()}>{p(['Log mitao', 'Delete log'])}</button>}
            <button type="button" className="btn btn-dark" onClick={() => { flush(); onToggle(); if (filled || task.trim()) toast(p([`${rangeName(slot.start, slot.end)} ka log save ho gaya`, `Log for ${rangeName(slot.start, slot.end)} saved`])); }}>{p(['Ho gaya', 'Done'])}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function EndTime({ slot, onEnd }: { slot: Slot; onEnd: (end: number) => Promise<string> }) {
  const { p } = useSession();
  const [value, setValue] = useState(toClock(slot.end));
  const [error, setError] = useState('');
  useEffect(() => setValue(toClock(slot.end)), [slot.end]);
  const end = parseClock(value, slot.start);

  return (
    <div className="slot-endtime">
      <label className="slot-label" htmlFor={`end-${slot.hour}`}>
        {p([`Time: ${timeName(slot.start)} se kab tak?`, `Time: from ${timeName(slot.start)} until?`])}
      </label>
      <div className="row">
        <input id={`end-${slot.hour}`} type="time" className="input grow" value={value} onChange={(e) => { setValue(e.target.value); setError(''); }} />
        <button type="button" className="btn" disabled={end === null || end === slot.end} onClick={() => void onEnd(end!).then(setError)}>
          {p(['Time set karo', 'Set time'])}
        </button>
      </div>
      <div className="small muted">{p(['Iske baad ke khaali slot yahin se bante hain. Bhare hue slot apne aap nahi badalte. Yeh time aage ke khaali dino mein bhi rahega.', 'Empty slots after this follow from here. Filled slots never change by themselves. These times carry on to later empty days.'])}</div>
      {error && <div role="alert" className="error">{error}</div>}
    </div>
  );
}
