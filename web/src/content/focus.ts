import type { Pair } from '../i18n/strings.ts';

export type PomodoroMode = 'classic' | 'long';
export type Phase = 'work' | 'brk' | 'long';

/** Module 4: classic 25/5 ×4 then a long break; Student Pomodoro 50/10 ×2 then 30. */
export const POMODORO: Record<PomodoroMode, { work: number; brk: number; long: number; rounds: number }> = {
  classic: { work: 25, brk: 5, long: 15, rounds: 4 },
  long: { work: 50, brk: 10, long: 30, rounds: 2 }
};

export const defaultMode = (role: 'student' | 'pro'): PomodoroMode => (role === 'pro' ? 'classic' : 'long');

export const modeName = (mode: PomodoroMode, role: 'student' | 'pro'): Pair =>
  mode === 'classic' ? ['Classic', 'Classic'] : role === 'pro' ? ['Deep Work', 'Deep work'] : ['Student', 'Student'];

/** Activity 4 thought categories. Index 4 is Academics for students, Work for professionals. */
export const thoughtTypes = (role: 'student' | 'pro'): Pair[] => [
  ['Aane wala task', 'Upcoming task'],
  ['Adhoora task', 'Incomplete task'],
  ['Random soch', 'Random thought'],
  ['Rishte', 'Relationships'],
  role === 'pro' ? ['Kaam', 'Work'] : ['Padhai', 'Academics'],
  ['Aage ki chinta', 'Future anxiety'],
  ['Pareshan karne wali soch', 'Distressing thought']
];

export const thoughtActions: Pair[] = [
  ['Schedule karo', 'Schedule it'],
  ['Reminder lagao', 'Set a reminder'],
  ['SMART goal banao', 'Make a SMART goal'],
  ['Kisi se baat karo', 'Talk to someone'],
  ['Kuch nahi', 'Nothing needed']
];
