// Activity 10 defaults, shared by the API and the browser-only (GitHub Pages) build.

/** 8 time blocks per day; categories index the role's 9-item list (7 = sleep). */
const WEEKDAY = { student: [7, 0, 2, 3, 4, 5, 6, 7], pro: [7, 0, 2, 3, 2, 5, 6, 7] };
const WEEKEND = [7, 0, 1, 4, 6, 5, 6, 7];

export const IDEAL = { student: [5, 5, 30, 10, 10, 5, 5, 30, 0], pro: [5, 5, 30, 10, 5, 5, 10, 30, 0] };

export const defaultPlan = (role: 'student' | 'pro') => Array.from({ length: 7 }, (_, d) => (d < 5 ? WEEKDAY[role] : WEEKEND).slice());
