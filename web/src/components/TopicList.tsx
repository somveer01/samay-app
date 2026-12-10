import { useState, type FormEvent } from 'react';
import { TASK_MAX, sameName } from '../../../server/src/dayplan.ts';
import { cleanTopics, TOPIC_MAX, type Topic } from '../../../server/src/topics.ts';
import { today } from '../api.ts';
import { useFeedback } from '../feedback.tsx';
import { dayLabel } from '../format.ts';
import { useSession } from '../session.tsx';

interface Props {
  topics: Topic[];
  /** Returns true once saved. */
  onSave: (next: Topic[]) => Promise<boolean>;
}

/** The topics of each goal: how many are done, tick them off, add more. */
export function TopicList({ topics, onSave }: Props) {
  const { p, lang } = useSession();
  const { confirm, toast } = useFeedback();
  const [goal, setGoal] = useState('');
  const [lines, setLines] = useState('');
  const [error, setError] = useState('');

  const groups = new Map<string, { name: string; list: Topic[] }>();
  for (const t of topics) {
    const group = groups.get(sameName(t.goal)) ?? { name: t.goal, list: [] };
    group.list.push(t);
    groups.set(sameName(t.goal), group);
  }

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const fresh = lines.split('\n').map((x) => x.trim()).filter(Boolean).map((title) => ({ goal: goal.trim(), title }));
    const next = cleanTopics([...topics, ...fresh]);
    if (!Array.isArray(next)) {
      setError(p([`Har topic ek line mein, ${TOPIC_MAX} akshar tak.`, `One topic per line, up to ${TOPIC_MAX} characters.`]));
      return;
    }
    setError('');
    const added = next.length - topics.length;
    if (await onSave(next)) {
      setLines('');
      toast(added ? p([`${added} topic jud gaye`, `${added} topics added`]) : p(['Yeh topics pehle se hain', 'These topics are already there']));
    }
  };

  const tick = (topic: Topic, done: boolean) =>
    void onSave(topics.map((t) => (t === topic ? { goal: t.goal, title: t.title, ...(done && { done: today() }) } : t)));

  const remove = async (topic: Topic) => {
    const ok = await confirm({
      title: p(['Topic hatana hai?', 'Remove this topic?']),
      body: `${topic.goal} · “${topic.title}”`,
      confirmLabel: p(['Haan, hatao', 'Remove']),
      danger: true
    });
    if (ok) await onSave(topics.filter((t) => t !== topic));
  };

  return (
    <section className="card stack-sm" aria-labelledby="topics-title">
      <div id="topics-title" className="bold">{p(['Topics (goal ke hisaab se)', 'Topics by goal'])}</div>
      <div className="muted small">{p(['Jo-jo karna hai uski list banao. Schedule se plan bharne par agla bacha hua topic apne aap lag jata hai.', 'List what you have to get through. Filling the plan from the schedule picks the next unfinished topic.'])}</div>

      {[...groups].map(([id, { name, list }]) => {
        const done = list.filter((t) => t.done).length;
        return (
          <details key={id} className="topic-group">
            <summary>
              <span className="grow bold">{name}</span>
              <span className="small bold">{p([`${list.length} mein se ${done} ho gaye`, `${done} of ${list.length} done`])}</span>
            </summary>
            <div className="bar" aria-hidden="true"><span style={{ width: `${Math.round((done * 100) / list.length)}%`, background: 'var(--green)' }} /></div>
            {list.map((t) => (
              <div key={t.title} className="topic-row">
                <label className="grow">
                  <input type="checkbox" checked={!!t.done} onChange={(e) => tick(t, e.target.checked)} />
                  <span className="grow" style={{ overflowWrap: 'anywhere', ...(t.done && { textDecoration: 'line-through', color: 'var(--muted)' }) }}>{t.title}</span>
                  {t.done && <span className="small muted">{dayLabel(t.done, lang)}</span>}
                </label>
                <button type="button" className="icon-btn" aria-label={`${t.title}: ${p(['hatao', 'remove'])}`} onClick={() => void remove(t)}>×</button>
              </div>
            ))}
          </details>
        );
      })}

      <form className="stack-sm" onSubmit={(e) => void add(e)}>
        <label className="small bold">{p(['Kis goal ke topics', 'Topics for which goal'])}
          <input className="input" list="plan-goals" maxLength={TASK_MAX} value={goal} placeholder={p(['Jaise: Azure', 'e.g. Azure'])} onChange={(e) => { setGoal(e.target.value); setError(''); }} />
        </label>
        <label className="small bold">{p(['Topics, har line mein ek', 'Topics, one per line'])}
          <textarea id="topic-lines" className="input" rows={3} style={{ padding: '10px 14px', resize: 'vertical' }} value={lines}
            placeholder={'Virtual Network\nStorage account\nApp Service'} onChange={(e) => { setLines(e.target.value); setError(''); }} />
        </label>
        {error && <div role="alert" className="error">{error}</div>}
        <button className="btn btn-dark" disabled={!goal.trim() || !lines.trim()}>{p(['Topics jodo', 'Add topics'])}</button>
      </form>
    </section>
  );
}
