import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadPrefs, playCue, savePrefs, startAlarm, stopAlarm, unlockAudio, type AlarmPrefs } from './alarm.ts';
import { api, today } from './api.ts';
import { POMODORO, type Phase, type PomodoroMode } from './content/focus.ts';
import { useSession } from './session.tsx';

interface TimerState {
  mode: PomodoroMode;
  phase: Phase;
  round: number;
  /** Wall-clock end while running; null while paused. Survives tab sleep and reloads. */
  endsAt: number | null;
  /** Remaining ms of the phase while paused. */
  remaining: number;
  /** Dev-only demo speed: 60 means one real second counts as a minute. */
  speed: number;
}

const phaseMs = (mode: PomodoroMode, phase: Phase) => POMODORO[mode][phase] * 60_000;
const fresh = (mode: PomodoroMode, speed = 1): TimerState => ({ mode, phase: 'work', round: 1, endsAt: null, remaining: phaseMs(mode, 'work'), speed });
const isIdle = (s: TimerState) => s.endsAt === null && s.phase === 'work' && s.round === 1 && s.remaining === phaseMs(s.mode, 'work');

function load(key: string): TimerState | null {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? 'null') as TimerState | null;
    return s && POMODORO[s.mode] ? s : null;
  } catch { return null; }
}

interface TimerValue {
  state: TimerState;
  left: number;
  running: boolean;
  start: () => void;
  pause: () => void;
  skip: () => void;
  reset: (mode?: PomodoroMode) => void;
  setSpeed: (speed: number) => void;
  /** Increments when a work block finishes, so screens can refresh stats. */
  completed: number;
  /** Message of the alarm that is ringing right now, or null. */
  ringing: string | null;
  silence: () => void;
  prefs: AlarmPrefs;
  setPrefs: (prefs: AlarmPrefs) => void;
}

const Ctx = createContext<TimerValue | null>(null);

/** Lives above the screens so the timer keeps going (and records sessions) on any tab. */
export function TimerProvider({ defaultMode, children }: { defaultMode: PomodoroMode; children: ReactNode }) {
  const { p, user } = useSession();
  const key = `samay.timer.${user?.id ?? 0}`;
  const [state, setState] = useState<TimerState>(() => load(key) ?? fresh(defaultMode));
  const [now, setNow] = useState(Date.now());
  const [completed, setCompleted] = useState(0);
  const [ringing, setRinging] = useState<string | null>(null);
  const [prefs, setPrefsState] = useState(loadPrefs);

  const silence = useCallback(() => { stopAlarm(); setRinging(null); }, []);
  const setPrefs = (next: AlarmPrefs) => { savePrefs(next); setPrefsState(next); if (!next.sound) stopAlarm(); };
  useEffect(() => () => stopAlarm(), []);

  useEffect(() => { localStorage.setItem(key, JSON.stringify(state)); }, [key, state]);

  // While untouched, follow the saved / role default mode.
  useEffect(() => {
    setState((s) => (isIdle(s) && s.mode !== defaultMode ? fresh(defaultMode, s.speed) : s));
  }, [defaultMode]);

  const running = state.endsAt !== null;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [running]);

  const left = running ? Math.max(0, (state.endsAt! - now) * state.speed) : state.remaining;

  // After a reload with a timer running, the first tap anywhere allows sound again.
  useEffect(() => {
    if (!running) return;
    window.addEventListener('pointerdown', unlockAudio);
    return () => window.removeEventListener('pointerdown', unlockAudio);
  }, [running]);

  // A sleeping phone can't ring on time, so hold the screen on while counting down.
  useEffect(() => {
    if (!running || !prefs.awake || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let done = false;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => { if (done) void l.release(); else lock = l; }).catch(() => undefined);
    };
    hold();
    document.addEventListener('visibilitychange', hold); // the lock drops when the app is hidden
    return () => { done = true; document.removeEventListener('visibilitychange', hold); void lock?.release(); };
  }, [running, prefs.awake]);

  const advance = useCallback((s: TimerState): TimerState => {
    const cfg = POMODORO[s.mode];
    let phase: Phase = 'work';
    let round = s.round;
    if (s.phase === 'work') phase = s.round >= cfg.rounds ? 'long' : 'brk';
    else round = s.phase === 'long' ? 1 : s.round + 1;
    return { ...s, phase, round, endsAt: null, remaining: phaseMs(s.mode, phase) };
  }, []);

  // Phase finished: record a work block, notify, and stop at the next phase.
  useEffect(() => {
    if (!running || left > 0) return;
    const done = state;
    setState(advance(done));
    if (done.phase === 'work') {
      void api('/focus/sessions', 'POST', { date: today(), mode: done.mode, minutes: POMODORO[done.mode].work }).catch(() => undefined);
      setCompleted((n) => n + 1);
    }
    const body = done.phase === 'work' ? p(['Focus block poora! Ab break lo.', 'Focus block done! Take a break.']) : p(['Break khatam. Wapas focus par.', 'Break over. Back to focus.']);
    setRinging(body);
    const sound = loadPrefs();
    if (sound.sound) startAlarm(sound.tone);
    if ('Notification' in window && Notification.permission === 'granted') {
      // Phones only allow notifications through the service worker.
      const opts = { body, icon: `${import.meta.env.BASE_URL}icon-192.png`, tag: 'samay-timer', renotify: true, requireInteraction: true, vibrate: [500, 200, 500] };
      navigator.serviceWorker?.getRegistration()
        .then((reg) => { if (reg) return reg.showNotification('Samay', opts); new Notification('Samay', opts); })
        .catch(() => undefined);
    }
  }, [running, left, state, advance, p]);

  useEffect(() => {
    document.title = running ? `${clock(left)} · Samay` : 'Samay';
  }, [running, left]);

  const value: TimerValue = {
    state, left, running, completed, ringing, silence, prefs, setPrefs,
    start: () => {
      silence();
      unlockAudio();
      if (prefs.sound) playCue('start');
      if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
      setState((s) => ({ ...s, endsAt: Date.now() + s.remaining / s.speed }));
      setNow(Date.now());
    },
    pause: () => {
      if (prefs.sound) playCue('pause');
      setState((s) => ({ ...s, endsAt: null, remaining: Math.max(0, (s.endsAt! - Date.now()) * s.speed) }));
    },
    skip: () => { silence(); setState((s) => advance(s)); },
    reset: (mode) => { silence(); setState((s) => fresh(mode ?? s.mode, s.speed)); },
    setSpeed: (speed) => setState((s) => {
      const rem = s.endsAt === null ? s.remaining : Math.max(0, (s.endsAt - Date.now()) * s.speed);
      return { ...s, speed, remaining: rem, endsAt: s.endsAt === null ? null : Date.now() + rem / speed };
    })
  };
  return (
    <Ctx.Provider value={value}>
      {children}
      {/* Shown on every screen when a phase ends. */}
      {ringing && (
        <div className="alarm-overlay" role="alertdialog" aria-modal="true" aria-label={ringing}>
          <div className="alarm-box">
            <div className="h2">{ringing}</div>
            <button type="button" className="btn btn-dark btn-lg btn-block" autoFocus onClick={silence}>{p(['Alarm band karo', 'Stop alarm'])}</button>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

export function useTimer(): TimerValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTimer outside TimerProvider');
  return v;
}

export function clock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
