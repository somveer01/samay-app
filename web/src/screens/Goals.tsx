import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import { SMART, goalExamples } from '../content/checks.ts';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

type Kind = 'primary' | 'balance';
type Field = 'main' | 's' | 'm' | 'a' | 'r' | 't';
type Goal = Record<Field, string>;
const EMPTY: Goal = { main: '', s: '', m: '', a: '', r: '', t: '' };

export function Goals() {
  const { p, t, role } = useSession();
  const { data, setData } = useApi<{ goals: Record<Kind, Goal | null> }>('/goals');
  const [kind, setKind] = useState<Kind>('primary');
  const [draft, setDraft] = useState<Goal>(EMPTY);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const saved = data?.goals[kind] ?? EMPTY;
  const ex = goalExamples(role)[kind];

  // Fill the form when the goals first load or the tab changes, never after a save:
  // the user may already be typing in the next field when the response comes back.
  const loaded = !!data;
  useEffect(() => {
    if (!loaded) return;
    setDraft(data?.goals[kind] ?? EMPTY);
    setStatus('idle');
  }, [loaded, kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = async (field: Field) => {
    const value = draft[field].trim();
    if (value === saved[field]) return;
    setStatus('saving');
    try {
      const r = await api<{ goal: Goal }>(`/goals/${kind}`, 'PUT', { [field]: value });
      setData((prev) => ({ goals: { ...(prev?.goals ?? { primary: null, balance: null }), [kind]: r.goal } }));
      setStatus('saved');
    } catch { setStatus('error'); }
  };

  const score = SMART.filter((x) => draft[x.key].trim()).length;
  const tabs: [Kind, [string, string]][] = [
    ['primary', role === 'pro' ? ['Career', 'Career'] : ['Padhai / Career', 'Study / Career']],
    ['balance', ['Life balance', 'Life balance']]
  ];

  return (
    <div className="stack">
      <div className="chip-row" role="group" aria-label={p(['Goal type', 'Goal type'])} style={{ gap: 8 }}>
        {tabs.map(([k, label]) => <button key={k} type="button" className="chip" style={{ borderRadius: 12 }} aria-pressed={kind === k} onClick={() => setKind(k)}>{p(label)}</button>)}
      </div>

      <label className="field">
        {p(['Mera main goal kya hai?', 'What is my main goal?'])}
        <textarea className="input input-strong" rows={2} maxLength={500} placeholder={p(ex.main)} value={draft.main}
          onChange={(e) => setDraft({ ...draft, main: e.target.value })} onBlur={() => void commit('main')} />
      </label>

      <div className="row">
        <span className="progress grow"><span style={{ width: `${score * 20}%`, background: 'var(--orange)' }} /></span>
        <span className="bold">{score} / 5</span>
        <span className="small" role="status" style={{ width: 70, textAlign: 'right', color: status === 'error' ? 'var(--danger)' : 'var(--muted)' }}>
          {status === 'saving' ? p(['Save…', 'Saving…']) : status === 'saved' ? p(['✓ Saved', '✓ Saved']) : status === 'error' ? t('saveFailed') : ''}
        </span>
      </div>

      {SMART.map((x) => (
        <div key={x.key} className="card row" style={{ alignItems: 'flex-start', gap: 12, padding: 12 }}>
          <div aria-hidden="true" style={{ width: 36, height: 36, flex: 'none', borderRadius: 10, background: draft[x.key].trim() ? 'var(--yellow)' : 'var(--track)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--display)', fontSize: 18, fontWeight: 700 }}>{x.letter}</div>
          <label className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span className="bold">{x.name}</span>
            <span className="small muted">{p(x.hint)}</span>
            <textarea className="input" rows={2} maxLength={1000} placeholder={p(ex[x.key])} value={draft[x.key]}
              onChange={(e) => setDraft({ ...draft, [x.key]: e.target.value })} onBlur={() => void commit(x.key)} />
          </label>
        </div>
      ))}
      {score === 5 && draft.main.trim() && (
        <div className="card-dark">
          <div className="accent">{p(['Goal SMART hai!', 'Your goal is SMART!'])}</div>
          <div>{p(['Ab ise aaj ke Rule of 3 mein ek chhote task ke roop mein daalo.', 'Now add a small step from it to today’s Rule of 3.'])}</div>
          <a className="btn btn-yellow" href="#/home" style={{ marginTop: 10 }}>{p(['Aaj ka plan kholo', 'Open today’s plan'])}</a>
        </div>
      )}
    </div>
  );
}
