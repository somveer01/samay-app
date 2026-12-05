import { useCallback, useEffect, useRef, useState } from 'react';
import { defaultEnds, durationName, parseClock, rangeName, slotsFor, timeName, toClock, type Slot } from '../../../server/src/slots.ts';
import { api, ApiError } from '../api.ts';
import { DateBar, LogTabs } from '../components/DateBar.tsx';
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
}

interface Day { hours: HourLog[]; ends: number[] }

const EMPTY = (hour: number): HourLog => ({ hour, task: '', urgent: '', important: '', energy: '', productivity: '' });

type Field = 'urgent' | 'important' | 'energy' | 'productivity';
const GROUPS: { field: Field; title: Pair; options: [Pair, string][] }[] = [
  { field: 'urgent', title: ['Urgent?', 'Urgent?'], options: [[['Haan', 'Yes'], 'Y'], [['Nahi', 'No'], 'N']] },
  { field: 'important', title: ['Important?', 'Important?'], options: [[['Haan', 'Yes'], 'Y'], [['Nahi', 'No'], 'N']] },
  { field: 'energy', title: ['Energy', 'Energy'], options: [[['High', 'High'], 'High'], [['Medium', 'Medium'], 'Medium'], [['Low', 'Low'], 'Low']] },
  { field: 'productivity', title: ['Productivity', 'Productivity'], options: [[['Productive', 'Productive'], 'Productive'], [['Neutral', 'Neutral'], 'Neutral'], [['Nahi', 'Not'], 'Not Productive']] }
];

export function Log({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { p, t } = useSession();
  const { data, setData, error, reload } = useApi<Day>(`/logs?date=${date}`);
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
  const saveTimes = async (body: { hour: number; end: number } | { reset: true }): Promise<string> => {
    try {
      const r = await api<{ ends: number[] }>('/logs/times', 'PUT', { date, ...body });
      setData((prev) => prev && { ...prev, ends: r.ends });
      return '';
    } catch (err) {
      const code = err instanceof ApiError ? err.data.error : '';
      if (code === 'would_hide') return p(['Isse is din ya aage ke din ke aakhri bhare hue slot bahar ho jayenge. Chhota time chuno ya pehle un slots ko khaali karo.', 'This would push filled late slots on this or a later day out of view. Pick a shorter time or clear them first.']);
      if (code === 'bad_time') return p(['Khatam hone ka time shuru hone ke baad ka rakho (kam se kam 5 minute, zyada se zyada 12 ghante, aur raat 12 baje tak).', 'The end must be after the start (5 minutes to 12 hours, and no later than midnight).']);
      return t('saveFailed');
    }
  };

  return (
    <div className="stack">
      <LogTabs current="log" date={date} />
      <DateBar date={date} onChange={onDate} />
      <div className="muted">{p(['Har slot par tap karo aur likho us time ka main kaam kya tha. Time bhi wahin badal sakte ho.', 'Tap each slot and note the main thing you did. You can change its time there too.'])} {data ? `${filled} / ${slots.length} ${p(['poore.', 'done.'])}` : ''}</div>
      {!!error && !data && <div className="card row"><span className="grow error">{t('errNetwork')}</span><button className="btn" onClick={() => void reload()}>{t('retry')}</button></div>}
      {msg && <div role="alert" className="error">{msg}</div>}
      <div className="stack-sm">
        {slots.map((slot, i) => (
          <SlotCard key={`${date}-${slot.hour}`} slot={slot} last={i === slots.length - 1} log={byHour.get(slot.hour) ?? EMPTY(slot.hour)} isOpen={open === slot.hour}
            onToggle={() => setOpen(open === slot.hour ? null : slot.hour)} onSave={(patch) => save(slot.hour, patch)}
            onEnd={(end) => saveTimes({ hour: slot.hour, end })} />
        ))}
      </div>
      {custom && (
        <button type="button" className="btn btn-ghost" style={{ color: 'var(--blue)' }} onClick={() => void saveTimes({ reset: true }).then(setMsg)}>
          {p(['Time wapas 1-1 ghante ka karo', 'Reset to one-hour slots'])}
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
  isOpen: boolean;
  onToggle: () => void;
  onSave: (p: Partial<HourLog>) => void;
  onEnd: (end: number) => Promise<string>;
}

function SlotCard({ slot, last, log, isOpen, onToggle, onSave, onEnd }: SlotProps) {
  const { p, lang } = useSession();
  const { confirm, toast } = useFeedback();
  const [task, setTask] = useState(log.task);
  // Keep what is being typed (trailing spaces too) unless the saved text really differs.
  useEffect(() => setTask((cur) => (cur.trim() === log.task ? cur : log.task)), [log.task]);
  const rated = log.urgent && log.important;
  const q = rated ? quadrant(log.urgent === 'Y', log.important === 'Y') : null;
  const filled = !!(log.task || log.urgent || log.important || log.energy || log.productivity);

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
    onSave({ task: '', urgent: '', important: '', energy: '', productivity: '' });
    toast(p([`${range} ka log mita diya`, `Log for ${range} deleted`]));
  };

  return (
    <div className="card" style={{ padding: 0, borderColor: isOpen ? 'var(--ink)' : undefined }}>
      <button type="button" aria-expanded={isOpen} onClick={onToggle}
        style={{ width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 10, border: 0, background: 'transparent', textAlign: 'left', padding: '8px 12px' }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>
            {rangeName(slot.start, slot.end)}
            <span style={{ color: filled ? 'var(--blue)' : undefined }}> · {durationName(slot.end - slot.start, lang)}</span>
          </span>
          <span style={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: log.task ? 'var(--ink)' : 'var(--muted)' }}>
            {log.task || p(['Khaali', 'Empty'])}
          </span>
        </span>
        <span className="tag" style={{ flex: 'none', background: q?.bg ?? '#f1eee6', color: q?.fg ?? 'var(--ink)' }}>{q ? p(q.name) : p(['+ Bharo', '+ Add'])}</span>
      </button>
      {isOpen && (
        <div className="stack-sm" style={{ padding: '0 12px 12px' }}>
          {!last && <EndTime slot={slot} onEnd={onEnd} />}
          <input className="input" maxLength={120} placeholder={p(['Is time mein kya kiya?', 'What did you do in this slot?'])} aria-label={p(['Task', 'Task'])}
            value={task} onChange={(e) => type(e.target.value)} onBlur={flush} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
          {GROUPS.map((g) => (
            <div key={g.field}>
              <div className="small bold" style={{ marginBottom: 4 }}>{p(g.title)}</div>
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
    <div className="stack-sm" style={{ gap: 4 }}>
      <label className="small bold" htmlFor={`end-${slot.hour}`}>
        {p([`Time: ${timeName(slot.start)} se kab tak?`, `Time: from ${timeName(slot.start)} until?`])}
      </label>
      <div className="row">
        <input id={`end-${slot.hour}`} type="time" className="input grow" value={value} onChange={(e) => { setValue(e.target.value); setError(''); }} />
        <button type="button" className="btn" disabled={end === null || end === slot.end} onClick={() => void onEnd(end!).then(setError)}>
          {p(['Time set karo', 'Set time'])}
        </button>
      </div>
      <div className="small muted">{p(['Iske baad ke saare slot yahin se 1-1 ghante ke ho jayenge. Yeh time aage ke dino mein bhi rahega.', 'Every later slot becomes one hour from here. These times carry on to the following days.'])}</div>
      {error && <div role="alert" className="error">{error}</div>}
    </div>
  );
}
