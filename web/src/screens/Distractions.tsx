import { api } from '../api.ts';
import { thoughtActions, thoughtTypes } from '../content/focus.ts';
import { pct } from '../format.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

interface Thought { id: number; text: string; type: number; action: number; createdAt: string }

export function Distractions() {
  const { p, t, role } = useSession();
  const { confirm, toast } = useFeedback();
  const { data, setData, reload } = useApi<{ thoughts: Thought[]; counts: number[] }>('/thoughts');
  const types = thoughtTypes(role);
  const thoughts = data?.thoughts ?? [];
  const counts = data?.counts ?? Array(7).fill(0);
  const total = thoughts.length;
  const topIndex = counts.indexOf(Math.max(...counts));

  const update = async (th: Thought, patch: Partial<Pick<Thought, 'type' | 'action'>>) => {
    const next = { ...th, ...patch };
    const nextCounts = [...counts];
    if (patch.type !== undefined) { nextCounts[th.type]--; nextCounts[patch.type]++; }
    setData({ thoughts: thoughts.map((x) => (x.id === th.id ? next : x)), counts: nextCounts });
    try { await api(`/thoughts/${th.id}`, 'PATCH', patch); } catch { void reload(); }
  };

  const remove = async (th: Thought) => {
    const ok = await confirm({ title: p(['Yeh soch mitani hai?', 'Delete this thought?']), body: `“${th.text}”`, confirmLabel: p(['Haan, mitao', 'Delete']), danger: true });
    if (!ok) return;
    const nextCounts = [...counts];
    nextCounts[th.type]--;
    setData({ thoughts: thoughts.filter((x) => x.id !== th.id), counts: nextCounts });
    try { await api(`/thoughts/${th.id}`, 'DELETE'); toast(p(['Soch mita di', 'Thought deleted'])); } catch { void reload(); }
  };

  return (
    <div className="stack">
      <div className="card stack-sm">
        <div className="bold">{p(['Aapko sabse zyada kya distract karta hai?', 'What distracts you most?'])}</div>
        {types.map((label, i) => {
          const v = pct(counts[i], total);
          return (
            <div key={i} className="bar-row small">
              <span className="label" style={{ width: 128 }}>{p(label)}</span>
              <span className="bar" style={{ height: 10 }}><span style={{ width: `${v}%`, background: 'var(--orange)' }} /></span>
              <span className="val">{v}%</span>
            </div>
          );
        })}
        {total >= 3 && (
          <div className="small" style={{ background: 'var(--yellow-soft)', borderRadius: 10, padding: 10 }}>
            <b>{p(['Salah:', 'Tip:'])}</b> {p([`Sabse zyada "${p(types[topIndex])}" wali sochein aati hain. Kaam shuru karne se pehle inhe likh kar dimaag khaali kar lo.`, `"${p(types[topIndex])}" thoughts come up most. Write them down before you start work to clear your mind.`])}
          </div>
        )}
      </div>

      {data && total === 0 && (
        <div className="card stack-sm">
          <div className="bold">{p(['Abhi koi soch save nahi hai', 'No thoughts saved yet'])}</div>
          <div className="muted">{p(['Focus ke dauran jo bhi soch aaye, Focus screen par likh lo. Yahan uski category aur action chuno.', 'Note any thought that pops up during Focus. Pick its category and action here.'])}</div>
          <a className="btn btn-dark" href="#/focus">{p(['Focus par jao', 'Go to Focus'])}</a>
        </div>
      )}

      {thoughts.map((th) => (
        <div key={th.id} className="card stack-sm">
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <div className="grow" style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{th.text}</div>
            <button type="button" aria-label={p(['Soch hatao', 'Delete thought'])} onClick={() => void remove(th)}
              style={{ width: 44, height: 44, flex: 'none', border: 0, background: 'transparent', color: 'var(--muted)', fontSize: 22, marginTop: -10 }}>×</button>
          </div>
          <div className="grid2" style={{ gap: 8 }}>
            <label className="small bold" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {p(['Kis type ki soch', 'Type of thought'])}
              <select className="input" style={{ minHeight: 44, fontSize: 13, padding: '0 8px' }} value={th.type} onChange={(e) => void update(th, { type: Number(e.target.value) })}>
                {types.map((label, i) => <option key={i} value={i}>{p(label)}</option>)}
              </select>
            </label>
            <label className="small bold" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {p(['Kya karein', 'Possible action'])}
              <select className="input" style={{ minHeight: 44, fontSize: 13, padding: '0 8px' }} value={th.action} onChange={(e) => void update(th, { action: Number(e.target.value) })}>
                {thoughtActions.map((label, i) => <option key={i} value={i}>{p(label)}</option>)}
              </select>
            </label>
          </div>
        </div>
      ))}
      {!data && <div className="muted">{t('loading')}</div>}
    </div>
  );
}
