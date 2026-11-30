import type { Pair } from '../i18n/strings.ts';

export interface Quadrant {
  id: 'do' | 'schedule' | 'delegate' | 'limit';
  name: Pair;
  bg: string;
  fg: string;
}

/** Module 1, Urgent–Important matrix. "Neither" is limited, not dropped: the module says
 *  these tasks are part of a balanced life. */
export function quadrant(urgent: boolean, important: boolean): Quadrant {
  if (urgent && important) return { id: 'do', name: ['Abhi karo', 'Do it now'], bg: 'var(--orange)', fg: '#fff' };
  if (important) return { id: 'schedule', name: ['Schedule karo', 'Schedule it'], bg: 'var(--blue)', fg: '#fff' };
  if (urgent) return { id: 'delegate', name: ['Delegate karo', 'Delegate'], bg: 'var(--yellow)', fg: 'var(--ink)' };
  return { id: 'limit', name: ['Limit karo', 'Limit it'], bg: 'var(--sand)', fg: 'var(--ink)' };
}
