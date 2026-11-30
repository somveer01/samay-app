import { today } from './api.ts';

export function hourName(h: number): string {
  const x = ((h % 24) + 24) % 24;
  const n = x % 12 === 0 ? 12 : x % 12;
  return `${n} ${x < 12 ? 'am' : 'pm'}`;
}

export function hourRange([start, end]: [number, number]): string {
  return `${hourName(start)} – ${hourName(end)}`;
}

/** 'Aaj' / 'Today', 'Kal' / 'Yesterday', else '28 Nov'. */
export function dayLabel(date: string, lang: 'hi' | 'en'): string {
  if (date === today()) return lang === 'en' ? 'Today' : 'Aaj';
  if (date === today(-1)) return lang === 'en' ? 'Yesterday' : 'Kal';
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(lang === 'en' ? 'en-IN' : 'en-IN', { day: 'numeric', month: 'short', weekday: 'short' });
}

export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export const pct = (n: number, d: number) => (d ? Math.round((n * 100) / d) : 0);
