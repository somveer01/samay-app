import { useState, type FormEvent } from 'react';
import { api, ApiError, today } from '../api.ts';
import { BestHoursCard } from '../components/BestHoursCard.tsx';
import { BackupReminder } from '../components/DataSafety.tsx';
import { lessons } from '../content/lessons.ts';
import { quadrant } from '../content/quadrant.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';
import { useLessonProgress } from './Learn.tsx';

function NextLessonCard() {
  const { p, role } = useSession();
  const { data } = useLessonProgress();
  if (!data) return null;
  const list = lessons(role);
  const next = list.findIndex((_, i) => !data.read.includes(i));
  return (
    <a href={next >= 0 ? `#/lesson/${next}` : '#/learn'} className="list-btn card-blue" style={{ color: '#fff' }}>
      <span style={{ flex: 1 }}>
        <span className="small" style={{ display: 'block', fontWeight: 600, color: '#cfe0f5' }}>
          {next >= 0 ? `${p(['Aage padho', 'Continue'])} · Module ${next + 1}` : p(['Course poora!', 'Course complete!'])}
        </span>
        <span className="bold" style={{ display: 'block', fontSize: 15 }}>{next >= 0 ? p(list[next].title) : p(['Saare modules dobara dekho', 'Review all modules'])}</span>
      </span>
      <span style={{ fontFamily: 'var(--display)', fontWeight: 700 }}>{data.read.length} / {list.length}</span>
    </a>
  );
}

export interface Task {
  id: number;
  date: string;
  name: string;
  urgent: boolean;
  important: boolean;
  done: boolean;
}

const MAX = 3;

export function Home() {
  const { t, p } = useSession();
  const { confirm, toast } = useFeedback();
  const date = today();
  const { data, setData, error, reload } = useApi<{ tasks: Task[] }>(`/tasks?date=${date}`);
  const tasks = data?.tasks ?? [];
  const [name, setName] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [important, setImportant] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  // The first open urgent + important task is today's "frog" (Module 5).
  const frogId = tasks.find((x) => !x.done && x.urgent && x.important)?.id;

  const replace = (task: Task) => setData({ tasks: tasks.map((x) => (x.id === task.id ? task : x)) });

  const toggle = async (task: Task) => {
    replace({ ...task, done: !task.done });
    try {
      replace((await api<{ task: Task }>(`/tasks/${task.id}`, 'PATCH', { done: !task.done })).task);
      if (!task.done) toast(p(['Shabaash! Task poora hua', 'Nice! Task done']));
    }
    catch { replace(task); setMsg(t('saveFailed')); }
  };

  const remove = async (task: Task) => {
    const ok = await confirm({ title: p(['Task hatana hai?', 'Remove this task?']), body: `“${task.name}”`, confirmLabel: p(['Haan, hatao', 'Remove']), danger: true });
    if (!ok) return;
    setData({ tasks: tasks.filter((x) => x.id !== task.id) });
    try { await api(`/tasks/${task.id}`, 'DELETE'); toast(p(['Task hata diya', 'Task removed'])); }
    catch { void reload(); setMsg(t('saveFailed')); }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setMsg('');
    try {
      const r = await api<{ task: Task }>('/tasks', 'POST', { date, name: name.trim(), urgent, important });
      setData({ tasks: [...tasks, r.task] });
      setName('');
      toast(p(['Task add ho gaya', 'Task added']));
    } catch (err) {
      setMsg(err instanceof ApiError && err.data.error === 'rule_of_3' ? p(['Aaj ke 3 tasks ho gaye.', 'You already have 3 tasks today.']) : t('saveFailed'));
    } finally { setBusy(false); }
  };

  const advice = quadrant(urgent, important);
  const doneCount = tasks.filter((x) => x.done).length;

  return (
    <div className="stack">
      {__LOCAL__ && <BackupReminder />}
      <BestHoursCard />
      <section className="stack-sm" aria-labelledby="rule3">
        <div className="spread">
          <h2 id="rule3" className="h2">Rule of 3</h2>
          <span className="muted">{doneCount} / {tasks.length} {p(['poore', 'done'])}</span>
        </div>
        <div className="muted">{p(['Aaj ke sirf 3 bade kaam. Har task ko Urgent / Important tag karo, app batayega kya karna hai.', 'Just 3 big tasks today. Tag each one urgent / important and the app tells you what to do.'])}</div>

        {!!error && !data && (
          <div className="card row"><span className="grow error">{t('errNetwork')}</span><button className="btn" onClick={() => void reload()}>{t('retry')}</button></div>
        )}

        {tasks.map((task) => {
          const q = quadrant(task.urgent, task.important);
          return (
            <div key={task.id} className="card card-tight row" style={{ gap: 10 }}>
              <button
                type="button" aria-pressed={task.done} aria-label={p(['Task poora mark karo', 'Mark task done'])} onClick={() => void toggle(task)}
                style={{ width: 44, height: 44, flex: 'none', borderRadius: 22, border: '2px solid var(--ink)', background: task.done ? 'var(--green)' : '#fff', color: '#fff', fontSize: 18, fontWeight: 700, padding: 0 }}
              >{task.done ? '✓' : ''}</button>
              <div className="grow">
                <div style={{ fontWeight: 600, textDecoration: task.done ? 'line-through' : 'none', overflowWrap: 'anywhere' }}>{task.name}</div>
                <div className="row" style={{ gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                  <span className="tag" style={{ background: q.bg, color: q.fg }}>{p(q.name)}</span>
                  {task.id === frogId && <span className="tag" style={{ background: 'var(--green-soft)', color: '#1f4d17' }}>Frog task</span>}
                </div>
              </div>
              <button type="button" aria-label={p(['Task hatao', 'Remove task'])} onClick={() => void remove(task)}
                style={{ width: 44, height: 44, flex: 'none', border: 0, background: 'transparent', color: 'var(--muted)', fontSize: 22 }}>×</button>
            </div>
          );
        })}

        {data && tasks.length < MAX && (
          <form className="card stack-sm" style={{ borderStyle: 'dashed', borderColor: '#a8a193' }} onSubmit={add}>
            <input className="input" maxLength={120} placeholder={p(['Naya bada task likho', 'Add a big task'])} aria-label={p(['Naya task', 'New task'])} value={name} onChange={(e) => setName(e.target.value)} />
            <div className="chip-row">
              <button type="button" className="chip" aria-pressed={urgent} onClick={() => setUrgent(!urgent)}>Urgent</button>
              <button type="button" className="chip" aria-pressed={important} onClick={() => setImportant(!important)}>Important</button>
            </div>
            <div className="muted">{p(['Salah:', 'Tip:'])} <b style={{ color: 'var(--ink)' }}>{p(advice.name)}</b></div>
            <button className="btn btn-orange" disabled={busy || !name.trim()}>{p(['Task add karo', 'Add task'])}</button>
          </form>
        )}
        {tasks.length >= MAX && <div className="muted">{p(['3 bade tasks ho gaye. Isse zyada overwhelm karta hai.', 'That’s 3 big tasks. More than this gets overwhelming.'])}</div>}
        {msg && <div role="alert" className="error">{msg}</div>}
      </section>

      <NextLessonCard />

      <div className="grid2">
        {[
          { href: '#/plan', title: p(['Kal ka plan', 'Plan tomorrow']), sub: p(['Aur plan vs asli', 'And plan vs actual']) },
          { href: '#/goals', title: 'SMART Goals', sub: p(['Apna goal likho', 'Write your goal']) },
          { href: '#/quiz', title: p(['Taal-matol?', 'Procrastinating?']), sub: p(['5 sawaal, turant salah', '5 questions, instant tips']) },
          { href: '#/energy', title: 'Energy check', sub: p(['4 tarah ki energy', 'Four kinds of energy']) },
          { href: '#/week', title: p(['Hafte ka plan', 'Weekly plan']), sub: p(['Schedule vs ideal', 'Schedule vs ideal']) }
        ].map((s) => (
          <a key={s.href} href={s.href} className="card" style={{ minHeight: 72, color: 'var(--ink)', textDecoration: 'none' }}>
            <span className="bold" style={{ display: 'block' }}>{s.title}</span>
            <span className="small" style={{ color: 'var(--muted)' }}>{s.sub}</span>
          </a>
        ))}
      </div>
    </div>
  );
}
