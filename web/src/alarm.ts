// Pomodoro sounds, made with Web Audio so they work offline with no audio files.
// Phones only allow sound after a tap, so unlockAudio() must run from the Start button;
// the same audio context is then reused when the timer ends minutes later.
import type { Pair } from './i18n/strings.ts';

export type Ringtone = 'alarm' | 'bell' | 'chime';

export const RINGTONES: { id: Ringtone; name: Pair }[] = [
  { id: 'alarm', name: ['Alarm', 'Alarm'] },
  { id: 'bell', name: ['Ghanti', 'Bell'] },
  { id: 'chime', name: ['Madhur', 'Chime'] }
];

export interface AlarmPrefs {
  sound: boolean;
  tone: Ringtone;
  /** Keep the screen on while a timer runs, so the alarm can ring on time. */
  awake: boolean;
}

const KEY = 'samay.alarm';
const DEFAULTS: AlarmPrefs = { sound: true, tone: 'alarm', awake: true };
const RING_MS = 60_000;

export function loadPrefs(): AlarmPrefs {
  try { return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<AlarmPrefs>) }; }
  catch { return DEFAULTS; }
}
export const savePrefs = (prefs: AlarmPrefs) => localStorage.setItem(KEY, JSON.stringify(prefs));

let ctx: AudioContext | null = null;
let playing: OscillatorNode[] = [];
let repeat = 0;
let giveUp = 0;

export function unlockAudio() {
  try {
    // iPhone: play even with the ring/silent switch on silent, where supported.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    ctx ??= new AudioContext();
    if (ctx.state !== 'running') void ctx.resume();
  } catch { /* no audio available */ }
}

/** One note: frequency (Hz), start and length (s). */
function note(freq: number, at: number, length: number, type: OscillatorType, volume: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + at;
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
  playing.push(osc);
  osc.onended = () => { playing = playing.filter((x) => x !== osc); };
}

/** One round of a ringtone, about 1.5 s long. */
export function playTone(tone: Ringtone) {
  unlockAudio();
  if (tone === 'alarm') [0, 0.2, 0.4, 0.6, 0.9, 1.1].forEach((at) => note(988, at, 0.15, 'square', 0.5));
  else if (tone === 'bell') [0, 0.7].forEach((at) => { note(880, at, 0.9, 'sine', 0.8); note(1760, at, 0.6, 'sine', 0.3); note(2637, at, 0.3, 'sine', 0.15); });
  else [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.28, 0.7, 'triangle', 0.8));
}

/** Short rising (start) or falling (pause) signal. */
export function playCue(kind: 'start' | 'pause') {
  unlockAudio();
  const notes = kind === 'start' ? [660, 990] : [660, 440];
  notes.forEach((f, i) => note(f, i * 0.16, 0.22, 'sine', 0.6));
}

/** Ring until stopAlarm(), or for a minute. */
export function startAlarm(tone: Ringtone) {
  stopAlarm();
  const ring = () => {
    playTone(tone);
    navigator.vibrate?.([500, 200, 500, 200, 500]);
  };
  ring();
  repeat = window.setInterval(ring, 2200);
  giveUp = window.setTimeout(stopAlarm, RING_MS);
}

export function stopAlarm() {
  window.clearInterval(repeat);
  window.clearTimeout(giveUp);
  playing.forEach((o) => { try { o.stop(); } catch { /* already stopped */ } });
  playing = [];
  navigator.vibrate?.(0);
}
