import { api } from '../api.ts';
import { lessons } from '../content/lessons.ts';
import { useFeedback } from '../feedback.tsx';
import { useSession } from '../session.tsx';
import { useApi } from '../useApi.ts';

export function useLessonProgress() {
  return useApi<{ read: number[] }>('/checks/lessons');
}

export function Learn() {
  const { p, role } = useSession();
  const list = lessons(role);
  const { data } = useLessonProgress();
  const read = new Set(data?.read ?? []);

  return (
    <div className="stack-sm" style={{ gap: 10 }}>
      <div className="card stack-sm">
        <div className="spread"><span className="bold">Course progress</span><span className="bold">{read.size} / {list.length}</span></div>
        <div className="progress"><span style={{ width: `${(read.size / list.length) * 100}%` }} /></div>
      </div>
      {list.map((m, i) => {
        const done = read.has(i);
        return (
          <a key={i} href={`#/lesson/${i}`} className="list-btn" style={{ minHeight: 76 }}>
            <span className="badge" style={{ background: done ? 'var(--green-soft)' : 'var(--yellow)' }}>M{i + 1}</span>
            <span className="grow" style={{ flex: 1, minWidth: 0 }}>
              <span className="bold" style={{ display: 'block', fontSize: 15 }}>{p(m.title)}</span>
              <span className="small" style={{ color: 'var(--muted)' }}>{p(m.sub)}</span>
            </span>
            <span className="tag" style={{ background: done ? 'var(--green)' : 'var(--track)', color: done ? '#fff' : 'var(--ink)' }}>
              {done ? p(['Padh liya', 'Done']) : p(['Naya', 'New'])}
            </span>
          </a>
        );
      })}
    </div>
  );
}

export function LessonScreen({ index }: { index: number }) {
  const { p, t, role } = useSession();
  const m = lessons(role)[index];
  const { toast } = useFeedback();
  const { data, setData } = useLessonProgress();
  if (!m) return <div className="muted">{p(['Yeh lesson nahi mila.', 'Lesson not found.'])}</div>;
  const isRead = !!data?.read.includes(index);

  const toggle = async () => {
    const read = isRead ? (data?.read ?? []).filter((x) => x !== index) : [...(data?.read ?? []), index];
    setData({ read });
    try {
      await api(`/checks/lessons/${index}`, 'PUT', { read: !isRead });
      if (!isRead) toast(p(['Module poora padh liya', 'Module marked as read']));
    } catch { setData(data); toast(t('saveFailed'), 'error'); }
  };

  return (
    <article className="stack" style={{ gap: 12 }}>
      <div className="card-yellow stack-sm" style={{ gap: 6 }}>
        <div className="small bold">INTRODUCTION</div>
        <div style={{ fontSize: 15 }}>{p(m.intro)}</div>
      </div>
      {m.sections.map((s, si) => (
        <section key={si} className="card">
          <h2 style={{ fontSize: 17, marginBottom: 8 }}>{p(s.title)}</h2>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {s.items.map((it, ii) => <li key={ii}>{p(it)}</li>)}
          </ul>
        </section>
      ))}
      <div className="card-dark"><div className="accent">Conclusion</div><div>{p(m.end)}</div></div>
      <a className="btn btn-orange btn-lg" href={`#/${m.exercise.route}`}>{p(m.exercise.label)}</a>
      <button type="button" className="btn" aria-pressed={isRead} onClick={() => void toggle()}
        style={isRead ? { background: 'var(--green)', color: '#fff', borderColor: 'var(--green)' } : undefined}>
        {isRead ? p(['✓ Padh liya', '✓ Marked as read']) : p(['Padh liya, mark karo', 'Mark as read'])}
      </button>
      {index < 4 && <a className="link-btn" href={`#/lesson/${index + 1}`} style={{ display: 'flex', alignItems: 'center' }}>{p(['Agla module →', 'Next module →'])}</a>}
    </article>
  );
}
