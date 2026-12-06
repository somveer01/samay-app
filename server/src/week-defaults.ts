// Activity 10 defaults, shared by the API and the browser-only (GitHub Pages) build.

/** Block ends of a default day: 12-6 am, 6-8, 8-2 pm, 2-4, 4-6, 6-8, 8-10 and 10-12 pm. */
const ENDS = [360, 480, 840, 960, 1080, 1200, 1320, 1440];

/** 8 time blocks per day; goals index the role's 9-item list (7 = sleep). */
const WEEKDAY = { student: [7, 0, 2, 3, 4, 5, 6, 7], pro: [7, 0, 2, 3, 2, 5, 6, 7] };
const WEEKEND = [7, 0, 1, 4, 6, 5, 6, 7];

export const IDEAL = { student: [5, 5, 30, 10, 10, 5, 5, 30, 0], pro: [5, 5, 30, 10, 5, 5, 10, 30, 0] };

export const defaultWeek = (role: 'student' | 'pro') =>
  Array.from({ length: 7 }, (_, d) => (d < 5 ? WEEKDAY[role] : WEEKEND).map((cat, i) => ({ end: ENDS[i], cat })));
