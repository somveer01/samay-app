import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import { DateBar, LogTabs } from '../components/DateBar.tsx';
import { quadrant } from '../content/quadrant.ts';
import { hourName } from '../format.ts';
import type { Pair } from '../i18n/strings.ts';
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

const EMPTY = (hour: number): HourLog => ({ hour, task: '', urgent: '', important: '', energy: '', productivity: '' });
// Same order as the Excel sheets: the day starts at 4 am.
const HOURS = Array.from({ length: 24 }, (_, i) => (i + 4) % 24);

type Field = 'urgent' | 'important' | 'energy' | 'productivity';
const GROUPS: { field: Field; title: Pair; options: [Pair, string][] }[] = [
  { field: 'urgent', title: ['Urgent?', 'Urgent?'], options: [[['Haan', 'Yes'], 'Y'], [['Nahi', 'No'], 'N']] },
  { field: 'important', title: ['Important?', 'Important?'], options: [[['Haan', 'Yes'], 'Y'], [['Nahi', 'No'], 'N']] },
  { field: 'energy', title: ['Energy', 'Energy'], options: [[['High', 'High'], 'High'], [['Medium', 'Medium'], 'Medium'], [['Low', 'Low'], 'Low']] },
  { field: 'productivity', title: ['Productivity', 'Productivity'], options: [[['Productive', 'Productive'], 'Productive'], [['Neutral', 'Neutral'], 'Neutral'], [['Nahi', 'Not'], 'Not Productive']] }
];

export function Log({ date, onDate }: { date: string; onDate: (d: string) => void }) {
  const { p, t } = useSession();
  const { data, setData, error, reload } = useApi<{ hours: HourLog[] }>(`/logs?date=${date}`);
  const [open, setOpen] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const byHour = new Map((data?.hours ?? []).map((h) => [h.hour, h]));
  const filled = (data?.hours ?? []).filter((h) => h.urgent && h.important).length;

  useEffect(() => setOpen(null), [date]);

  const save = async (hour: number, patch: Partial<HourLog>) => {
    const before = data?.hours ?? [];
    const next = { ...(byHour.get(hour) ?? EMPTY(hour)), ...patch };
    setData({ hours: [...before.filter((h) => h.hour !== hour), next].sort((a, b) => a.hour - b.hour) });
    setMsg('');
    try {
      await api(`/logs/${hour}`, 'PUT', { date, ...patch });
    } catch {
      setData({ hours: before });
      setMsg(t('saveFailed'));
    }
  };

  return (
    <div className="stack">
      <LogTabs current="log" date={date} />
      <DateBar date={date} onChange={onDate} />
      <div className="muted">{p(['Har ghante par tap karo aur likho us ghante ka main kaam kya tha.', 'Tap each hour and note the main thing you did.'])} {filled} / 24 {p(['poore.', 'done.'])}</div>
      {!!error && !data && <div className="card row"><span className="grow error">{t('errNetwork')}</span><button className="btn" onClick={() => void reload()}>{t('retry')}</button></div>}
      {msg && <div role="alert" className="error">{msg}</div>}
      <div className="stack-sm">
        {HOURS.map((hour) => (
          <Slot key={`${date}-${hour}`} log={byHour.get(hour) ?? EMPTY(hour)} isOpen={open === hour}
            onToggle={() => setOpen(open === hour ? null : hour)} onSave={(patch) => save(hour, patch)} />
        ))}
      </div>
    </div>
  );
}

function Slot({ log, isOpen, onToggle, onSave }: { log: HourLog; isOpen: boolean; onToggle: () => void; onSave: (p: Partial<HourLog>) => void }) {
  const { p } = useSession();
  const [task, setTask] = useState(log.task);
  useEffect(() => setTask(log.task), [log.task]);
  const rated = log.urgent && log.important;
  const q = rated ? quadrant(log.urgent === 'Y', log.important === 'Y') : null;
  const commitTask = () => { if (task.trim() !== log.task) onSave({ task: task.trim() }); };

  return (
    <div className="card" style={{ padding: 0, borderColor: isOpen ? 'var(--ink)' : undefined }}>
      <button type="button" aria-expanded={isOpen} onClick={onToggle}
        style={{ width: '100%', minHeight: 52, display: 'flex', alignItems: 'center', gap: 10, border: 0, background: 'transparent', textAlign: 'left', padding: '8px 12px' }}>
        <span style={{ width: 50, flex: 'none', fontSize: 12, fontWeight: 700, color: 'var(--muted)' }}>{hourName(log.hour)}</span>
        <span style={{ flex: 1, minWidth: 0, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: log.task ? 'var(--ink)' : 'var(--muted)' }}>
          {log.task || p(['Khaali', 'Empty'])}
        </span>
        <span className="tag" style={{ flex: 'none', background: q?.bg ?? '#f1eee6', color: q?.fg ?? 'var(--ink)' }}>{q ? p(q.name) : p(['+ Bharo', '+ Add'])}</span>
      </button>
      {isOpen && (
        <div className="stack-sm" style={{ padding: '0 12px 12px' }}>
          <input className="input" maxLength={120} placeholder={p(['Is ghante mein kya kiya?', 'What did you do this hour?'])} aria-label={p(['Task', 'Task'])}
            value={task} onChange={(e) => setTask(e.target.value)} onBlur={commitTask} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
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
        </div>
      )}
    </div>
  );
}
