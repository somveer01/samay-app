// Weekly schedule, shared by the API and the browser-only build.
// Each day is a list of blocks that run from 12 am to 12 am. A block has a goal (an index into
// the goal list, or -1 for none). Goals are the nine defaults until the user edits them.
import { IDEAL, defaultWeek } from './week-defaults.ts';

export const DAY_MINUTES = 24 * 60;
export const MIN_BLOCK = 5;
export const MAX_BLOCKS = 24;
export const MAX_GOALS = 20;
export const NAME_MAX = 30;
export const DEFAULT_GOALS = 9;

export interface Block {
  /** Minutes from midnight; the block starts where the one before it ends. */
  end: number;
  /** Goal index, or -1 when none is chosen. */
  cat: number;
}

/** What is saved. A null part follows the role's defaults. */
export interface WeekState {
  cats: string[] | null;
  plan: Block[][] | null;
  ideal: number[] | null;
}

export interface WeekView {
  cats: string[] | null;
  plan: Block[][];
  ideal: number[];
  customized: { plan: boolean; ideal: boolean; goals: boolean };
}

export type Role = 'student' | 'pro';

export const emptyWeek = (): WeekState => ({ cats: null, plan: null, ideal: null });

export function weekView(state: WeekState, role: Role): WeekView {
  return {
    cats: state.cats,
    plan: state.plan ?? defaultWeek(role),
    ideal: state.ideal ?? IDEAL[role].slice(),
    customized: { plan: !!state.plan, ideal: !!state.ideal, goals: !!state.cats }
  };
}

/** Weeks saved as eight fixed blocks a day (a goal number per block) become blocks with times. */
export function upgradePlan(plan: unknown): Block[][] | null {
  if (!Array.isArray(plan)) return null;
  const base = defaultWeek('student');
  return plan.map((day, d) => (Array.isArray(day) && day.every((x) => typeof x === 'number')
    ? (base[d] ?? base[0]).map((b, i) => ({ end: b.end, cat: Number.isInteger(day[i]) ? day[i] : -1 }))
    : day)) as Block[][];
}

export type BlockError = 'bad_time' | 'covers_next';

const startOf = (blocks: Block[], i: number) => (i ? blocks[i - 1].end : 0);

/** Move where block `i` ends. The next block gives or takes the time. */
export function setBlockEnd(blocks: Block[], i: number, end: number): Block[] | { error: BlockError } {
  if (i < 0 || i >= blocks.length - 1 || !Number.isInteger(end) || end - startOf(blocks, i) < MIN_BLOCK) return { error: 'bad_time' };
  if (blocks[i + 1].end - end < MIN_BLOCK) return { error: 'covers_next' };
  return blocks.map((b, k) => (k === i ? { ...b, end } : b));
}

/** Cut block `i` in two at `at`. The new, later part has no goal yet. */
export function splitBlock(blocks: Block[], i: number, at: number): Block[] | { error: 'bad_time' | 'too_many' } {
  const block = blocks[i];
  if (!block || !Number.isInteger(at) || at - startOf(blocks, i) < MIN_BLOCK || block.end - at < MIN_BLOCK) return { error: 'bad_time' };
  if (blocks.length >= MAX_BLOCKS) return { error: 'too_many' };
  return [...blocks.slice(0, i), { end: at, cat: block.cat }, { end: block.end, cat: -1 }, ...blocks.slice(i + 1)];
}

/** Drop block `i`; its time goes to the block before it (or after it, for the first). */
export function removeBlock(blocks: Block[], i: number): Block[] | null {
  if (blocks.length < 2 || i < 0 || i >= blocks.length) return null;
  if (i === 0) return blocks.slice(1);
  return blocks.filter((_, k) => k !== i).map((b, k) => (k === i - 1 ? { ...b, end: blocks[i].end } : b));
}

export function validDay(blocks: unknown, goals: number): blocks is Block[] {
  if (!Array.isArray(blocks) || !blocks.length || blocks.length > MAX_BLOCKS) return false;
  let start = 0;
  for (const b of blocks as Block[]) {
    if (!b || !Number.isInteger(b.end) || !Number.isInteger(b.cat) || b.cat < -1 || b.cat >= goals || b.end - start < MIN_BLOCK) return false;
    start = b.end;
  }
  return start === DAY_MINUTES;
}

export interface GoalEdit { from: number | null; name: string }

export type WeekAction = 'day' | 'goals' | 'ideal' | 'reset';
export type WeekError = 'bad_blocks' | 'bad_goals' | 'bad_ideal';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const clone = (blocks: Block[]) => blocks.map((b) => ({ ...b }));

/** Apply one change from the screen. Returns the new saved state, or why it was refused. */
export function weekChange(state: WeekState, role: Role, action: WeekAction, body: unknown): WeekState | { error: WeekError } {
  if (action === 'reset') return emptyWeek();
  const b = isObject(body) ? body : {};
  const now = weekView(state, role);
  const goals = now.cats?.length ?? DEFAULT_GOALS;

  if (action === 'day') {
    const targets = Array.isArray(b.copyTo) ? (b.copyTo as unknown[]) : [];
    const days = [b.day, ...targets];
    if (!days.every((d) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) || !validDay(b.blocks, goals)) return { error: 'bad_blocks' };
    const plan = now.plan.map(clone);
    for (const d of days as number[]) plan[d] = clone(b.blocks);
    return { ...state, plan };
  }

  if (action === 'ideal') {
    const { category, pct } = b;
    if (!Number.isInteger(category) || (category as number) < 0 || (category as number) >= goals || !Number.isInteger(pct) || (pct as number) < 0 || (pct as number) > 100) return { error: 'bad_ideal' };
    const ideal = now.ideal.slice();
    ideal[category as number] = pct as number;
    return { ...state, ideal };
  }

  // Goals: the whole new list, each entry saying which old goal it is (null for a new one).
  const list = b.goals;
  if (!Array.isArray(list) || !list.length || list.length > MAX_GOALS) return { error: 'bad_goals' };
  const seen = new Set<number>();
  const edits: GoalEdit[] = [];
  for (const item of list as unknown[]) {
    if (!isObject(item) || typeof item.name !== 'string') return { error: 'bad_goals' };
    const name = item.name.trim();
    const from = item.from;
    if (!name || name.length > NAME_MAX || (from !== null && (!Number.isInteger(from) || (from as number) < 0 || (from as number) >= goals || seen.has(from as number)))) return { error: 'bad_goals' };
    if (from !== null) seen.add(from as number);
    edits.push({ from: from as number | null, name });
  }
  const where = new Map(edits.map((e, i) => [e.from, i] as const));
  return {
    cats: edits.map((e) => e.name),
    plan: now.plan.map((day) => day.map((blk) => ({ ...blk, cat: blk.cat < 0 ? -1 : (where.get(blk.cat) ?? -1) }))),
    ideal: edits.map((e) => (e.from === null ? 0 : now.ideal[e.from]))
  };
}
