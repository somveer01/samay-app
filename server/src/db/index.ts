import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fromFourAm } from '../slots.ts';

export type Db = DatabaseSync;

const SCHEMA_VERSION = 6;

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');

  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  if (user_version < SCHEMA_VERSION) {
    const sql = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      // v3: the day now starts at midnight. Rows logged between midnight and 4 am happened on
      // the next date, and slot times saved for a 4 am start move to the new layout.
      if (user_version === 1 || user_version === 2) {
        // Through a copy, so a row never collides with one that has yet to move.
        db.exec(`CREATE TEMP TABLE night AS SELECT * FROM hour_logs WHERE hour < 4;
          DELETE FROM hour_logs WHERE hour < 4;
          UPDATE night SET date = date(date, '+1 day');
          INSERT INTO hour_logs SELECT * FROM night;
          DROP TABLE night;`);
      }
      if (user_version === 2) {
        const update = db.prepare('UPDATE slot_times SET ends = ? WHERE user_id = ? AND date = ?');
        for (const row of db.prepare('SELECT user_id, date, ends FROM slot_times').all() as { user_id: number; date: string; ends: string }[]) {
          update.run(JSON.stringify(fromFourAm(JSON.parse(row.ends) as number[])), row.user_id, row.date);
        }
      }
      // v6: a logged hour can name the weekly-schedule goal it went to.
      const columns = db.prepare('PRAGMA table_info(hour_logs)').all() as { name: string }[];
      if (!columns.some((x) => x.name === 'goal')) db.exec('ALTER TABLE hour_logs ADD COLUMN goal INTEGER NOT NULL DEFAULT -1');
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  return db;
}
