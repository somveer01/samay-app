// Keeping on-device data safe (GitHub Pages build): ask the browser never to evict it, and
// let the user keep a backup file outside the browser, which survives uninstall or a new phone.
import { cleanTopics } from '../../server/src/topics.ts';
import { today } from './api.ts';
import { KEY, load, upgrade, type Store } from './localApi.ts';

const FIRST_USE = 'samay.firstUse';
const LAST_BACKUP = 'samay.lastBackup';
const REMIND_AFTER = 7 * 24 * 60 * 60 * 1000;

/** Without this the browser may clear site data when the phone runs low on space. */
export async function keepStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch { return false; }
}

export function noteFirstUse() {
  if (!localStorage.getItem(FIRST_USE)) localStorage.setItem(FIRST_USE, String(Date.now()));
}

export const lastBackup = (): number | null => Number(localStorage.getItem(LAST_BACKUP)) || null;
const markBackup = () => localStorage.setItem(LAST_BACKUP, String(Date.now()));

/** True when there is something to lose and no backup for a week. */
export function backupDue(now = Date.now()): boolean {
  const s = load();
  const hasData = s.tasks.length > 0 || Object.keys(s.logs).length > 0 || s.thoughts.length > 0 || Object.keys(s.dayPlans).length > 0 || s.topics.length > 0 || !!s.goals.primary || !!s.goals.balance;
  const since = lastBackup() ?? (Number(localStorage.getItem(FIRST_USE)) || now);
  return hasData && now - since > REMIND_AFTER;
}

const fileText = () => JSON.stringify({ app: 'samay', version: 1, exportedAt: new Date().toISOString(), data: load() }, null, 1);

export function downloadBackup() {
  const url = URL.createObjectURL(new Blob([fileText()], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `samay-backup-${today()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  markBackup();
}

// Phones refuse to share .json files, so the shared copy is a .txt with the same content.
const shareFile = () => new File([fileText()], `samay-backup-${today()}.txt`, { type: 'text/plain' });

export const canShareBackup = () => !!navigator.canShare?.({ files: [shareFile()] });

/** Send the backup to Drive, WhatsApp, email… Throws AbortError if the user cancels. */
export async function shareBackup() {
  await navigator.share({ files: [shareFile()], title: 'Samay backup' });
  markBackup();
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const objects = (v: unknown) => Array.isArray(v) && v.every(isObject);
const lists = (v: unknown) => isObject(v) && Object.values(v).every(Array.isArray);

/** Returns the data in a backup file, or null if it isn't a usable Samay backup. */
export function readBackup(text: string): Store | null {
  let file: unknown;
  try { file = JSON.parse(text); } catch { return null; }
  if (!isObject(file) || file.app !== 'samay' || file.version !== 1 || !isObject(file.data)) return null;
  let d: Store;
  // A damaged file can make the upgrade itself throw.
  try { d = upgrade(file.data as Partial<Store>); } catch { return null; }
  const ok =
    isObject(d.user) && ['student', 'pro'].includes(d.user.role) && ['hi', 'en'].includes(d.user.lang) &&
    Number.isInteger(d.nextId) && objects(d.tasks) && objects(d.sessions) &&
    objects(d.thoughts) && d.thoughts.every((t) => Number.isInteger(t.type) && t.type >= 0 && t.type <= 6) &&
    lists(d.logs) && Object.values(d.logs).every(objects) &&
    lists(d.slotEnds) && Object.values(d.slotEnds).every((e) => e.length === 24 && e.every(Number.isInteger)) && lists(d.energy) && lists(d.techniques) &&
    Array.isArray(d.lessons) && isObject(d.quiz) && isObject(d.settings) && isObject(d.goals) &&
    lists(d.dayPlans) && Object.values(d.dayPlans).every(objects) && Array.isArray(cleanTopics(d.topics)) &&
    (d.cats === null || (Array.isArray(d.cats) && d.cats.every((x) => typeof x === 'string'))) &&
    (d.plan === null || (Array.isArray(d.plan) && d.plan.length === 7 && d.plan.every((x) => Array.isArray(x) && x.length > 0 && x.every((b) => isObject(b) && Number.isInteger(b.end) && Number.isInteger(b.cat))))) &&
    (d.ideal === null || (Array.isArray(d.ideal) && d.ideal.every(Number.isInteger)));
  return ok ? d : null;
}

/** Replaces everything on this device with the backup. */
export function restoreBackup(data: Store) {
  localStorage.setItem(KEY, JSON.stringify(data));
  markBackup();
}
