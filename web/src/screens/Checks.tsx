import { useState } from 'react';
import { api, today } from '../api.ts';
import { ENERGY, ENERGY_TIPS, QUIZ, TECHNIQUES, TECHNIQUE_GROUPS } from '../content/checks.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

/** Activity 5: procrastination questions with instant feedback. */
export function Quiz() {
  const { p, t } = useSession();
  const { toast } = useFeedback();
  const { data, setData } = useApi<{ answers: Record<string, 'Y' | 'N'> }>('/checks/quiz');
  const answers = data?.answers ?? {};

  const answer = async (i: number, value: 'Y' | 'N') => {
    const next = answers[i] === value ? null : value;
    const copy = { ...answers };
    if (next) copy[i] = next; else delete copy[i];
    setData({ answers: copy });
    try { await api(`/checks/quiz/${i}`, 'PUT', { answer: next }); } catch { setData({ answers }); toast(t('saveFailed'), 'error'); }
  };

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="muted">{p(['Jis task ko aap taal rahe ho, uske baare mein socho aur imaandari se jawab do.', 'Think of a task you keep putting off and answer honestly.'])}</div>
      {QUIZ.map((q, i) => (
        <div key={i} className="card stack-sm">
          <div style={{ fontWeight: 600 }}>{p(q.q)}</div>
          <div className="chip-row" style={{ gap: 8 }}>
            {(['Y', 'N'] as const).map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={answers[i] === v} onClick={() => void answer(i, v)}>{v === 'Y' ? p(['Haan', 'Yes']) : p(['Nahi', 'No'])}</button>
            ))}
          </div>
          {answers[i] && (
            <div className="small" style={{ background: 'var(--yellow-soft)', borderRadius: 10, padding: 10, fontSize: 13 }}>
              <b>{p(['Salah:', 'Tip:'])} </b>{p(answers[i] === 'Y' ? q.yes : q.no)}
            </div>
          )}
        </div>
      ))}
      {Object.keys(answers).length === QUIZ.length && (
        <a className="btn btn-dark" href="#/lesson/4">{p(['Module 5 ke techniques padho', 'Read the Module 5 techniques'])}</a>
      )}
    </div>
  );
}

/** Module 2: daily four-energy check. */
export function Energy() {
  const { p, t } = useSession();
  const { toast } = useFeedback();
  const date = today();
  const { data, setData } = useApi<{ items: string[]; trend: { date: string; n: number }[] }>(`/checks/energy?date=${date}`);
  const on = new Set(data?.items ?? []);

  const toggle = async (key: string) => {
    const was = on.has(key);
    const items = was ? [...on].filter((x) => x !== key) : [...on, key];
    if (data) setData({ ...data, items });
    try { await api('/checks/energy', 'PUT', { date, item: key, on: !was }); } catch { if (data) setData(data); toast(t('saveFailed'), 'error'); }
  };

  const scores = ENERGY.map((_, a) => [0, 1, 2].filter((b) => on.has(`${a}-${b}`)).length);
  const total = scores.reduce((x, y) => x + y, 0);
  const lowest = scores.indexOf(Math.min(...scores));

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="muted">{p(['Aaj ke liye: jis sawaal ka jawab "haan" hai, us par tap karo.', 'For today: tap every question you can answer “yes” to.'])}</div>
      {ENERGY.map((e, a) => (
        <div key={a} className="card stack-sm">
          <div className="spread"><span className="bold" style={{ fontSize: 15 }}>{p(e.name)}</span><span className="bold" style={{ color: 'var(--orange-ink)' }}>{scores[a]} / 3</span></div>
          {e.questions.map((q, b) => {
            const key = `${a}-${b}`;
            const yes = on.has(key);
            return (
              <button key={key} type="button" aria-pressed={yes} onClick={() => void toggle(key)}
                style={{ minHeight: 44, borderRadius: 10, border: '1px solid var(--line-strong)', textAlign: 'left', padding: '8px 12px', background: yes ? 'var(--green-soft)' : '#fff', fontSize: 13 }}>
                {yes ? '✓' : '○'} {p(q)}
              </button>
            );
          })}
        </div>
      ))}
      {data && (
        <div className="card-dark">
          <div className="accent">{p(['Aaj ka energy score', 'Today’s energy score'])}: {total} / 12</div>
          <div>{p(['Sabse kam:', 'Lowest:'])} <b>{p(ENERGY[lowest].name)}</b>. {p(ENERGY_TIPS[lowest])}</div>
          {data.trend.length > 1 && <div className="small" style={{ marginTop: 6 }}>{p(['Pichhle 7 din:', 'Last 7 days:'])} {data.trend.map((d) => d.n).join(' · ')}</div>}
        </div>
      )}
    </div>
  );
}

/** Modules 4 + 5: techniques with a "practised today" tick, plus the social media limit. */
export function Techniques() {
  const { p, t } = useSession();
  const { toast } = useFeedback();
  const date = today();
  const { data, setData } = useApi<{ done: number[]; daysThisWeek: number }>(`/checks/techniques?date=${date}`);
  const settings = useApi<{ settings: { socialLimit: number } }>('/settings');
  const [open, setOpen] = useState<number | null>(0);
  const done = new Set(data?.done ?? []);
  const limit = settings.data?.settings.socialLimit ?? 45;

  const toggle = async (i: number) => {
    const was = done.has(i);
    if (data) setData({ ...data, done: was ? data.done.filter((x) => x !== i) : [...data.done, i] });
    try { await api('/checks/techniques', 'PUT', { date, technique: i, on: !was }); } catch { if (data) setData(data); toast(t('saveFailed'), 'error'); }
  };

  const changeLimit = async (delta: number) => {
    const value = Math.max(0, Math.min(240, limit + delta));
    settings.setData({ settings: { ...(settings.data?.settings ?? { socialLimit: 45 }), socialLimit: value } });
    try { await api('/settings', 'PATCH', { socialLimit: value }); } catch { void settings.reload(); }
  };

  return (
    <div className="stack-sm" style={{ gap: 10 }}>
      <div className="card row">
        <div className="grow">
          <div className="bold">{p(['Social media limit', 'Social media limit'])}</div>
          <div className="muted">{limit} {p(['minute roz. Phone ke Digital Wellbeing / Screen Time mein yahi limit lagao.', 'minutes a day. Set the same limit in your phone’s Digital Wellbeing / Screen Time.'])}</div>
        </div>
        <button type="button" className="icon-btn" aria-label={p(['Limit 15 minute kam karo', 'Lower limit by 15 minutes'])} onClick={() => void changeLimit(-15)}>−</button>
        <button type="button" className="icon-btn" aria-label={p(['Limit 15 minute badhao', 'Raise limit by 15 minutes'])} onClick={() => void changeLimit(15)}>+</button>
      </div>
      {data && <div className="muted">{p(['Is hafte', 'This week'])}: {data.daysThisWeek} / 7 {p(['din practice ki', 'days practised'])} · {p(['Aaj', 'Today'])}: {done.size}</div>}
      {TECHNIQUES.map((x, i) => {
        const isOpen = open === i;
        const yes = done.has(i);
        return (
          <div key={i} className="card" style={{ padding: 0 }}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}
              style={{ width: '100%', minHeight: 56, display: 'flex', alignItems: 'center', gap: 10, border: 0, background: 'transparent', textAlign: 'left', padding: '10px 12px' }}>
              <span style={{ flex: 1 }}>
                <span className="bold" style={{ display: 'block' }}>{yes ? '✓ ' : ''}{p(x.name)}</span>
                <span className="small" style={{ color: 'var(--muted)' }}>{p(TECHNIQUE_GROUPS[x.group])}</span>
              </span>
              <span aria-hidden="true" style={{ fontSize: 20 }}>{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && (
              <div className="stack-sm" style={{ padding: '0 12px 12px' }}>
                <div>{p(x.how)}</div>
                <button type="button" className="btn" aria-pressed={yes} onClick={() => void toggle(i)}
                  style={yes ? { background: 'var(--green)', color: '#fff', borderColor: 'var(--green)' } : undefined}>
                  {yes ? p(['✓ Aaj practice ho gayi', '✓ Practised today']) : p(['Aaj practice ki', 'I practised this today'])}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Tools() {
  const { p, role } = useSession();
  const items: [string, [string, string], [string, string], string][] = [
    ['M1', ['Time Log + Matrix', 'Time log + matrix'], ['Har ghante ka record, auto Urgent–Important report', 'Log every hour, get an automatic urgent–important report'], 'log'],
    ['M2', ['4 Energy Check', 'Four-energy check'], ['Physical, emotional, mental, spiritual', 'Physical, emotional, mental, spiritual'], 'energy'],
    ['M3', ['SMART Goals', 'SMART goals'], role === 'pro' ? ['Career aur life balance goals', 'Career and life-balance goals'] : ['Padhai aur life balance goals', 'Study and life-balance goals'], 'goals'],
    ['M4', ['Pomodoro Focus', 'Pomodoro focus'], role === 'pro' ? ['Classic aur deep work timer', 'Classic and deep-work timer'] : ['Classic aur student timer', 'Classic and student timer'], 'focus'],
    ['M4', ['Distraction Tracker', 'Distraction tracker'], ['Kya dhyan bhatkata hai aur kya karein', 'What pulls your focus and what to do'], 'distract'],
    ['M5', ['Taal-matol Check', 'Procrastination check'], ['Taal-matol ki asli wajah', 'Find the real reason you put things off'], 'quiz'],
    ['M5', ['Techniques + Stress', 'Techniques + stress'], ['Eat the Frog, Rule of 3 aur baaki', 'Eat the Frog, Rule of 3 and more'], 'tech'],
    ['+', ['Din ka Plan', 'Day plan'], ['Kal ka plan banao, phir asli se milao', 'Plan ahead, then compare with what you did'], 'plan'],
    ['+', ['Hafte ki Progress', 'Weekly progress'], ['Is hafte aapne kitna kiya', 'How much you did this week'], 'progress'],
    ['+', ['Weekly Schedule', 'Weekly schedule'], ['Category wise asli vs ideal time', 'Actual vs ideal time by category'], 'week']
  ];
  return (
    <div className="stack-sm" style={{ gap: 10 }}>
      {items.map(([badge, title, sub, route]) => (
        <a key={route} href={`#/${route}`} className="list-btn">
          <span className="badge" style={{ width: 40, height: 40 }}>{badge}</span>
          <span style={{ flex: 1 }}>
            <span className="bold" style={{ display: 'block', fontSize: 15 }}>{p(title)}</span>
            <span className="small" style={{ color: 'var(--muted)' }}>{p(sub)}</span>
          </span>
        </a>
      ))}
    </div>
  );
}
