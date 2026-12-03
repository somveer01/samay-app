import { useEffect, useState, type FormEvent } from 'react';
import { RINGTONES, playTone, stopAlarm } from '../alarm.ts';
import { api, today } from '../api.ts';
import { POMODORO, modeName, type PomodoroMode } from '../content/focus.ts';
import { useSession } from '../session.tsx';
import { clock, useTimer } from '../timer.tsx';
import { useApi } from '../useApi.ts';

interface Stats { today: { sessions: number; minutes: number }; week: { sessions: number; minutes: number } }

export function Focus() {
  const { p, t, role } = useSession();
  const timer = useTimer();
  const { state, left, running } = timer;
  const cfg = POMODORO[state.mode];
  const total = cfg[state.phase] * 60_000;
  const stats = useApi<Stats>(`/focus/stats?date=${today()}`);
  const thoughts = useApi<{ thoughts: unknown[] }>('/thoughts');
  const [thought, setThought] = useState('');
  const [saved, setSaved] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => { if (timer.completed) void stats.reload(); }, [timer.completed]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickMode = (mode: PomodoroMode) => {
    if (mode === state.mode) return;
    timer.reset(mode);
    void api('/settings', 'PATCH', { pomodoroMode: mode }).catch(() => undefined);
  };

  const saveThought = async (e: FormEvent) => {
    e.preventDefault();
    if (!thought.trim()) return;
    setMsg('');
    try {
      await api('/thoughts', 'POST', { text: thought.trim() });
      setThought('');
      setSaved(p(['Likh liya. Wapas kaam par!', 'Noted. Back to work!']));
      void thoughts.reload();
      setTimeout(() => setSaved(''), 2500);
    } catch { setMsg(t('saveFailed')); }
  };

  const phaseLabel = state.phase === 'work' ? 'FOCUS TIME' : state.phase === 'brk' ? p(['CHHOTA BREAK', 'SHORT BREAK']) : p(['LAMBA BREAK', 'LONG BREAK']);
  const count = thoughts.data?.thoughts.length ?? 0;

  return (
    <div className="stack">
      <div className="chip-row" role="group" aria-label={p(['Pomodoro type', 'Pomodoro type'])} style={{ gap: 8 }}>
        {(['classic', 'long'] as const).map((m) => (
          <button key={m} type="button" className="chip" aria-pressed={state.mode === m} onClick={() => pickMode(m)} style={{ minHeight: 56, borderRadius: 14 }}>
            <span style={{ display: 'block', fontWeight: 700 }}>{p(modeName(m, role))}</span>
            <span className="small">{POMODORO[m].work} + {POMODORO[m].brk}, {POMODORO[m].rounds} {p(['round', 'rounds'])}</span>
          </button>
        ))}
      </div>

      <div className="card-dark stack-sm" style={{ borderRadius: 24, padding: 22, alignItems: 'center', gap: 12 }}>
        <div className="accent">{phaseLabel}</div>
        <div role="timer" aria-live="off" style={{ fontFamily: 'var(--display)', fontSize: 76, lineHeight: 1, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{clock(left)}</div>
        <div className="progress" style={{ width: '100%', height: 8, background: '#46433c' }}>
          <span style={{ width: `${Math.min(100, ((total - left) / total) * 100)}%`, background: 'var(--yellow)' }} />
        </div>
        <div style={{ fontSize: 13 }}>Round {state.round} / {cfg.rounds}</div>
        <div className="row" style={{ width: '100%' }}>
          <button type="button" className="btn btn-yellow" style={{ flex: 2, fontSize: 15 }} onClick={running ? timer.pause : timer.start}>
            {running ? 'Pause' : state.remaining < total ? p(['Jaari rakho', 'Resume']) : 'Start'}
          </button>
          <button type="button" className="btn" style={{ flex: 1, background: 'transparent', color: '#fff', borderColor: '#fff' }} onClick={timer.skip}>Skip</button>
          <button type="button" className="btn" style={{ flex: 1, background: 'transparent', color: '#fff', borderColor: '#fff' }} onClick={() => timer.reset()}>Reset</button>
        </div>
        {import.meta.env.DEV && (
          <button type="button" className="link-btn" style={{ color: '#fff', textDecoration: 'underline', fontSize: 13 }} aria-pressed={state.speed > 1}
            onClick={() => timer.setSpeed(state.speed > 1 ? 1 : 60)}>
            {state.speed > 1 ? 'Dev speed ON (1 sec = 1 min)' : 'Dev: speed up'}
          </button>
        )}
      </div>

      <div className="muted">
        {state.phase === 'work'
          ? p(['Ek time par ek hi task. Phone door rakho, multitasking mat karo.', 'One task at a time. Keep the phone away, no multitasking.'])
          : p(['Break mein kuch mat padho, kuch mat dekho. Utho, paani piyo, thoda chalo.', 'During the break, don’t read or watch anything. Stand up, drink water, walk a little.'])}
      </div>

      <section className="card stack-sm" aria-labelledby="alarm">
        <div className="bold" id="alarm">{p(['Alarm aur ringtone', 'Alarm and ringtone'])}</div>
        <button type="button" className="chip" aria-pressed={timer.prefs.sound} onClick={() => timer.setPrefs({ ...timer.prefs, sound: !timer.prefs.sound })}>
          {timer.prefs.sound ? p(['✓ Awaaz chalu hai', '✓ Sound is on']) : p(['Awaaz band hai', 'Sound is off'])}
        </button>
        <div className="chip-row" role="group" aria-label="Ringtone">
          {RINGTONES.map((r) => (
            <button key={r.id} type="button" className="chip" aria-pressed={timer.prefs.tone === r.id}
              onClick={() => { timer.setPrefs({ ...timer.prefs, tone: r.id }); stopAlarm(); playTone(r.id); }}>
              {p(r.name)}
            </button>
          ))}
        </div>
        <button type="button" className="chip" aria-pressed={timer.prefs.awake} onClick={() => timer.setPrefs({ ...timer.prefs, awake: !timer.prefs.awake })}>
          {timer.prefs.awake ? p(['✓ Timer chalte waqt screen on', '✓ Screen stays on while timing']) : p(['Screen on rakhna band hai', 'Screen may turn off'])}
        </button>
        <div className="small muted">{p(['Ringtone par tap karke sun lo. Media volume badhao aur app khula rakho; phone lock ho ya app band ho toh alarm nahi bajega.', 'Tap a ringtone to hear it. Turn up media volume and keep the app open; the alarm can’t ring if the phone is locked or the app is closed.'])}</div>
      </section>

      {stats.data && (
        <div className="grid2">
          <div className="card"><div className="small muted">{p(['Aaj', 'Today'])}</div><div className="h2">{stats.data.today.sessions} × · {stats.data.today.minutes} min</div></div>
          <div className="card"><div className="small muted">{p(['Pichhle 7 din', 'Last 7 days'])}</div><div className="h2">{stats.data.week.sessions} × · {stats.data.week.minutes} min</div></div>
        </div>
      )}

      <form className="card stack-sm" onSubmit={saveThought}>
        <div className="bold">{p(['Distraction Notebook', 'Distraction notebook'])}</div>
        <div className="muted">{p(['Kaam ke beech koi soch aayi? Yahan likho aur kaam ke baad dekho.', 'A thought popped up mid-task? Jot it here and look at it after.'])}</div>
        <div className="row">
          <input className="input grow" maxLength={280} placeholder={p(['Soch likho', 'Write the thought'])} aria-label={p(['Distracting soch', 'Distracting thought'])} value={thought} onChange={(e) => setThought(e.target.value)} />
          <button className="btn btn-orange" disabled={!thought.trim()}>Save</button>
        </div>
        {saved && <div role="status" className="small bold" style={{ color: 'var(--green)' }}>{saved}</div>}
        {msg && <div role="alert" className="error">{msg}</div>}
        <a className="link-btn" href="#/distract" style={{ display: 'flex', alignItems: 'center' }}>{count} {p(['sochein saved — dekho', 'thoughts saved — view'])}</a>
      </form>
    </div>
  );
}
