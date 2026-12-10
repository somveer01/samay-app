import { useEffect, useState } from 'react';
import { durationName, parseClock, rangeName, timeName, toClock } from '../../../server/src/slots.ts';
import { MAX_GOALS, NAME_MAX, removeBlock, setBlockEnd, splitBlock, type Block, type GoalEdit, type WeekView } from '../../../server/src/week.ts';
import { api } from '../api.ts';
import { DAYS, weekCategories } from '../content/checks.ts';
import { pct } from '../format.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

const DAY_MIN = 24 * 60;

/** 150 → '2h 30m'. */
const hm = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
};

const startOf = (blocks: Block[], i: number) => (i ? blocks[i - 1].end : 0);

export function WeekScreen() {
  const { p, t, role } = useSession();
  const { confirm, toast } = useFeedback();
  const { data, setData, reload } = useApi<WeekView>('/week');
  const [day, setDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [open, setOpen] = useState<number | null>(null);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [msg, setMsg] = useState('');

  if (!data) return <div className="muted">{t('loading')}</div>;

  const names = data.cats ?? weekCategories(role).map((c) => p(c));
  const blocks = data.plan[day];
  const minutes = names.map(() => 0);
  let unset = 0;
  for (const d of data.plan) d.forEach((b, i) => { const m = b.end - startOf(d, i); if (b.cat >= 0) minutes[b.cat] += m; else unset += m; });
  const idealTotal = data.ideal.reduce((a, b) => a + b, 0);

  /** Returns '' when saved, else a message. */
  const send = async (path: string, body?: unknown, method: 'PUT' | 'POST' = 'PUT'): Promise<string> => {
    setMsg('');
    try { setData(await api<WeekView>(path, method, body)); return ''; } catch { void reload(); return t('saveFailed'); }
  };

  const saveDay = (next: Block[], copyTo?: number[]) => {
    setData({ ...data, plan: data.plan.map((d, i) => (i === day ? next : d)) });
    void send('/week/day', { day, blocks: next, copyTo }).then(setMsg);
  };

  const setIdeal = (category: number, delta: number) => {
    const value = Math.max(0, Math.min(100, data.ideal[category] + delta));
    setData({ ...data, ideal: data.ideal.map((v, i) => (i === category ? value : v)) });
    void send('/week/ideal', { category, pct: value }).then(setMsg);
  };

  const saveGoals = (goals: GoalEdit[]) => send('/week/goals', { goals, was: names });

  const removeGoal = async (index: number) => {
    const used = data.plan.reduce((n, d) => n + d.filter((b) => b.cat === index).length, 0);
    const ok = await confirm({
      title: p(['Yeh goal hatana hai?', 'Remove this goal?']),
      body: p([`“${names[index]}” hat jayega.${used ? ` Iske ${used} blocks mein goal khaali ho jayega, unka time wahi rahega.` : ''} Log ke slots se bhi yeh goal hat jayega; task aur time rahenge.`, `“${names[index]}” will be removed.${used ? ` Its ${used} blocks will have no goal; their times stay.` : ''} It is cleared from log slots too; tasks and times stay.`]),
      confirmLabel: p(['Haan, hatao', 'Remove']),
      danger: true
    });
    if (!ok) return;
    const failed = await saveGoals(names.flatMap((name, from) => (from === index ? [] : [{ from, name }])));
    setMsg(failed);
    if (!failed) toast(p(['Goal hata diya', 'Goal removed']));
  };

  const copyDay = async () => {
    const ok = await confirm({
      title: p(['Baaki dino par lagayein?', 'Apply to the other days?']),
      body: p([`${p(DAYS[day])} ke blocks aur goals baaki 6 dino par bhi lag jayenge. Unka abhi ka schedule badal jayega.`, `${p(DAYS[day])}’s blocks and goals will replace the other 6 days.`]),
      confirmLabel: p(['Haan, lagao', 'Apply']),
      danger: true
    });
    if (!ok) return;
    saveDay(blocks, [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== day));
    toast(p(['Sabhi dino par lag gaya', 'Applied to every day']));
  };

  return (
    <div className="stack">
      <div className="row" style={{ gap: 4 }} role="group" aria-label={p(['Din chuno', 'Pick a day'])}>
        {DAYS.map((d, i) => (
          <button key={i} type="button" className="chip" style={{ flex: 1, minWidth: 0, padding: 0, fontSize: 12 }} aria-pressed={day === i} onClick={() => { setDay(i); setOpen(null); }}>{p(d)}</button>
        ))}
      </div>

      <div className="card stack-sm">
        <div className="spread">
          <div className="bold">{p(['Aapke goals', 'Your goals'])}</div>
          <button type="button" className="btn" style={{ minHeight: 38, fontSize: 13 }} aria-expanded={goalsOpen} onClick={() => setGoalsOpen(!goalsOpen)}>
            {goalsOpen ? p(['Band karo', 'Close']) : p(['Goal badlo / jodo', 'Edit / add goals'])}
          </button>
        </div>
        {!goalsOpen && <div className="muted small">{names.join(' · ')}</div>}
        {goalsOpen && (
          <GoalsPanel names={names} onRename={(from, name) => saveGoals(names.map((n, i) => ({ from: i, name: i === from ? name : n })))}
            onAdd={(name) => saveGoals([...names.map((n, i) => ({ from: i as number | null, name: n })), { from: null, name }])} onRemove={(i) => void removeGoal(i)} />
        )}
      </div>

      <div className="muted">{p(['Block par tap karke goal chuno ya uska time badlo. Din 12 baje raat se 12 baje raat tak chalta hai.', 'Tap a block to pick its goal or change its time. The day runs from 12 am to 12 am.'])}</div>
      <div className="slot-list">
        {blocks.map((b, i) => (
          <BlockCard key={`${day}-${i}-${b.end}`} blocks={blocks} i={i} names={names} isOpen={open === i}
            onToggle={() => setOpen(open === i ? null : i)} onApply={saveDay}
            onRemove={async () => {
              const next = removeBlock(blocks, i);
              const ok = next && await confirm({
                title: p(['Yeh block hatana hai?', 'Remove this block?']),
                body: p([`${rangeName(startOf(blocks, i), b.end)} ka time ${i ? 'pichhle' : 'agle'} block mein mil jayega.`, `${rangeName(startOf(blocks, i), b.end)} will be added to the ${i ? 'previous' : 'next'} block.`]),
                confirmLabel: p(['Haan, hatao', 'Remove']),
                danger: true
              });
              if (next && ok) { setOpen(null); saveDay(next); }
            }} />
        ))}
      </div>
      <button type="button" className="btn btn-ghost" style={{ color: 'var(--blue)' }} onClick={() => void copyDay()}>
        {p([`${p(DAYS[day])} ka schedule sabhi dino par lagao`, `Apply ${p(DAYS[day])}’s schedule to every day`])}
      </button>

      <div className="card stack-sm">
        <div className="bold">{p(['Hafte ka hisaab: schedule vs ideal', 'Your week: schedule vs ideal'])}</div>
        {names.map((name, i) => {
          const actual = pct(minutes[i], 7 * DAY_MIN);
          return (
            <div key={i} className="row" style={{ borderTop: '1px solid #efebe2', paddingTop: 6 }}>
              <div className="grow">
                <div className="spread" style={{ fontSize: 13 }}><span style={{ fontWeight: 600 }}>{name}</span><span>{hm(minutes[i])} · {actual}% / {data.ideal[i]}%</span></div>
                <div className="progress" style={{ height: 8 }}><span style={{ width: `${actual}%`, background: 'var(--blue)' }} /></div>
                <div style={{ height: 4, marginTop: 2, width: `${data.ideal[i]}%`, background: 'var(--orange)', borderRadius: 2 }} />
              </div>
              <button type="button" className="icon-btn" aria-label={`${name}: ${p(['ideal kam karo', 'decrease ideal'])}`} onClick={() => setIdeal(i, -5)}>−</button>
              <button type="button" className="icon-btn" aria-label={`${name}: ${p(['ideal badhao', 'increase ideal'])}`} onClick={() => setIdeal(i, 5)}>+</button>
            </div>
          );
        })}
        {unset > 0 && <div className="small muted" style={{ borderTop: '1px solid #efebe2', paddingTop: 6 }}>{p(['Goal nahi chuna:', 'No goal chosen:'])} {hm(unset)}</div>}
        <div className="small" style={{ color: idealTotal === 100 ? 'var(--muted)' : 'var(--danger)', fontWeight: idealTotal === 100 ? 400 : 700 }}>
          {p(['Neela = schedule, narangi = ideal. Ideal total:', 'Blue = schedule, orange = ideal. Ideal total:'])} {idealTotal}%
          {idealTotal !== 100 && p([' (100% hona chahiye)', ' (should be 100%)'])}
        </div>
      </div>
      <a href="#/progress" className="btn">{p(['Asli progress dekho (log se)', 'See actual progress (from the log)'])}</a>
      {msg && <div role="alert" className="error">{msg}</div>}
      <div className="muted small">{p(['Ek hafte baad dekho ki distribution sahi lag raha hai ya nahi, aur agle hafte ka schedule badlo.', 'After a week, check whether the split works for you and adjust next week’s schedule.'])}</div>
      {(data.customized.plan || data.customized.ideal || data.customized.goals) && (
        <button type="button" className="btn btn-ghost" style={{ color: 'var(--blue)' }} onClick={() => void confirm({ title: p(['Default schedule par wapas jaayein?', 'Reset to the default schedule?']), body: p([`Aapke goals, blocks ke time aur ideal % sab hat jayenge.${data.customized.goals ? ' Log ke slots mein chune hue goal bhi hat jayenge; task aur time rahenge.' : ''}`, `Your goals, block times and ideal percentages will be removed.${data.customized.goals ? ' Goals chosen in log slots are cleared too; tasks and times stay.' : ''}`]), confirmLabel: p(['Haan, reset', 'Reset']), danger: true })
          .then(async (ok) => { if (ok) { setOpen(null); await send('/week/reset', undefined, 'POST'); toast(p(['Default schedule wapas aa gaya', 'Default schedule restored'])); } })}>
          {p(['Default schedule par wapas jao', 'Reset to the default schedule'])}
        </button>
      )}
    </div>
  );
}

interface BlockProps {
  blocks: Block[];
  i: number;
  names: string[];
  isOpen: boolean;
  onToggle: () => void;
  onApply: (next: Block[]) => void;
  onRemove: () => void;
}

function BlockCard({ blocks, i, names, isOpen, onToggle, onApply, onRemove }: BlockProps) {
  const { p, lang } = useSession();
  const block = blocks[i];
  const start = startOf(blocks, i);
  const last = i === blocks.length - 1;
  const [endValue, setEndValue] = useState(toClock(block.end));
  const [splitValue, setSplitValue] = useState(toClock(Math.round((start + block.end) / 2 / 5) * 5));
  const [error, setError] = useState('');
  useEffect(() => setEndValue(toClock(block.end)), [block.end]);
  const end = parseClock(endValue, start);
  const at = parseClock(splitValue, start);

  const setEnd = () => {
    const r = setBlockEnd(blocks, i, end ?? NaN);
    if (!Array.isArray(r)) {
      setError(r.error === 'covers_next'
        ? p(['Yeh agle block ko poora dhak dega. Pehle agla block hatao ya uska time chhota karo.', 'This would cover the whole next block. Remove it first or make it shorter.'])
        : p(['Khatam hone ka time shuru hone ke baad ka rakho (kam se kam 5 minute).', 'The end must be after the start (at least 5 minutes).']));
      return;
    }
    setError('');
    onApply(r);
  };

  const split = () => {
    const r = splitBlock(blocks, i, at ?? NaN);
    if (!Array.isArray(r)) {
      setError(r.error === 'too_many' ? p(['Ek din mein 24 se zyada block nahi ho sakte.', 'A day can have at most 24 blocks.'])
        : p([`Baantne ka time ${timeName(start)} aur ${timeName(block.end)} ke beech (dono taraf kam se kam 5 minute) rakho.`, `Pick a time between ${timeName(start)} and ${timeName(block.end)}, at least 5 minutes from each end.`]));
      return;
    }
    setError('');
    onApply(r);
  };

  return (
    <div className={`slot${block.cat >= 0 ? ' slot-filled' : ''}${isOpen ? ' slot-open' : ''}`}>
      <button type="button" className="slot-head" aria-expanded={isOpen} onClick={onToggle}>
        <span className="slot-stripe" aria-hidden="true" style={{ background: block.cat >= 0 ? 'var(--blue)' : undefined }} />
        <span className="slot-time">
          <span className="slot-range">{rangeName(start, block.end)}</span>
          <span className="slot-duration">{durationName(block.end - start, lang)}</span>
        </span>
        <span className="slot-task">{block.cat >= 0 ? names[block.cat] : p(['Goal chuno', 'Pick a goal'])}</span>
        <span className="slot-add" aria-hidden="true">{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && (
        <div className="slot-body">
          <div className="slot-endtime">
            <label className="slot-label" htmlFor={`goal-${i}`}>{p(['Goal', 'Goal'])}</label>
            <select id={`goal-${i}`} className="input" value={block.cat} onChange={(e) => onApply(blocks.map((b, k) => (k === i ? { ...b, cat: Number(e.target.value) } : b)))}>
              <option value={-1}>{p(['— Goal chuno —', '— Pick a goal —'])}</option>
              {names.map((n, ci) => <option key={ci} value={ci}>{n}</option>)}
            </select>
          </div>
          {last ? (
            <div className="small muted">{p(['Aakhri block raat 12 baje tak chalta hai.', 'The last block runs until 12 am.'])}</div>
          ) : (
            <div className="slot-endtime">
              <label className="slot-label" htmlFor={`end-${i}`}>{p([`Time: ${timeName(start)} se kab tak?`, `Time: from ${timeName(start)} until?`])}</label>
              <div className="row">
                <input id={`end-${i}`} type="time" className="input grow" value={endValue} onChange={(e) => { setEndValue(e.target.value); setError(''); }} />
                <button type="button" className="btn" disabled={end === null || end === block.end} onClick={setEnd}>{p(['Time set karo', 'Set time'])}</button>
              </div>
              <div className="small muted">{p(['Agla block utna chhota ya bada ho jayega.', 'The next block gets shorter or longer to match.'])}</div>
            </div>
          )}
          <div className="slot-endtime">
            <label className="slot-label" htmlFor={`split-${i}`}>{p(['Block ko do hisson mein baanto: kahan se?', 'Split this block in two: at what time?'])}</label>
            <div className="row">
              <input id={`split-${i}`} type="time" className="input grow" value={splitValue} onChange={(e) => { setSplitValue(e.target.value); setError(''); }} />
              <button type="button" className="btn" disabled={at === null} onClick={split}>{p(['Baanto', 'Split'])}</button>
            </div>
          </div>
          {error && <div role="alert" className="error">{error}</div>}
          <div className="chip-row" style={{ gap: 8 }}>
            {blocks.length > 1 && <button type="button" className="btn btn-danger" onClick={onRemove}>{p(['Block hatao', 'Remove block'])}</button>}
            <button type="button" className="btn btn-dark" onClick={onToggle}>{p(['Ho gaya', 'Done'])}</button>
          </div>
        </div>
      )}
    </div>
  );
}

interface GoalsProps {
  names: string[];
  onRename: (index: number, name: string) => Promise<string>;
  onAdd: (name: string) => Promise<string>;
  onRemove: (index: number) => void;
}

function GoalsPanel({ names, onRename, onAdd, onRemove }: GoalsProps) {
  const { p } = useSession();
  const [fresh, setFresh] = useState('');
  const [error, setError] = useState('');

  const add = async () => {
    const name = fresh.trim();
    if (!name) return;
    setError(await onAdd(name));
    setFresh('');
  };

  return (
    <div className="stack-sm">
      {names.map((name, i) => (
        <GoalRow key={`${i}-${name}`} name={name} canRemove={names.length > 1} onSave={async (n) => setError(await onRename(i, n))} onRemove={() => onRemove(i)} />
      ))}
      {names.length < MAX_GOALS ? (
        <div className="row">
          <input className="input grow" maxLength={NAME_MAX} value={fresh} placeholder={p(['Naya goal ka naam', 'New goal name'])} aria-label={p(['Naya goal', 'New goal'])}
            onChange={(e) => setFresh(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void add(); }} />
          <button type="button" className="btn btn-dark" disabled={!fresh.trim()} onClick={() => void add()}>{p(['Jodo', 'Add'])}</button>
        </div>
      ) : <div className="small muted">{p([`Zyada se zyada ${MAX_GOALS} goal.`, `At most ${MAX_GOALS} goals.`])}</div>}
      <div className="small muted">{p(['Naam badal kar bahar tap karo, apne aap save hoga. Naya goal ideal % 0 se shuru hota hai.', 'Edit a name and tap outside to save it. A new goal starts at 0% ideal.'])}</div>
      {error && <div role="alert" className="error">{error}</div>}
    </div>
  );
}

function GoalRow({ name, canRemove, onSave, onRemove }: { name: string; canRemove: boolean; onSave: (name: string) => Promise<void>; onRemove: () => void }) {
  const { p } = useSession();
  const [draft, setDraft] = useState(name);
  const commit = () => {
    const next = draft.trim();
    if (!next) setDraft(name);
    else if (next !== name) void onSave(next);
  };
  return (
    <div className="row">
      <input className="input grow" maxLength={NAME_MAX} value={draft} aria-label={p(['Goal ka naam', 'Goal name'])}
        onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
      <button type="button" className="icon-btn" disabled={!canRemove} style={{ opacity: canRemove ? 1 : 0.35 }} aria-label={`${name}: ${p(['hatao', 'remove'])}`} onClick={onRemove}>×</button>
    </div>
  );
}
