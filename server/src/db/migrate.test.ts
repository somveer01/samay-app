import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDb } from './index.ts';

test('upgrading to the midnight day moves night rows to the next date', () => {
  const dir = mkdtempSync(join(tmpdir(), 'samay-mig-'));
  const path = join(dir, 'old.db');
  const old = openDb(path);
  old.exec(`INSERT INTO users (id, email) VALUES (1, 'a@example.com');
    INSERT INTO hour_logs (user_id, date, hour, task) VALUES
      (1, '2026-11-30', 2, 'night of 30th'), (1, '2026-12-01', 2, 'night of 1st'), (1, '2026-11-30', 9, 'morning');
    PRAGMA user_version = 2;`);
  old.close();

  const db = openDb(path);
  const rows = db.prepare('SELECT date, hour, task FROM hour_logs ORDER BY date, hour').all() as { date: string; hour: number; task: string }[];
  assert.deepEqual(rows.map((r) => `${r.date} ${r.hour} ${r.task}`), ['2026-11-30 9 morning', '2026-12-01 2 night of 30th', '2026-12-02 2 night of 1st']);
  db.close();
  rmSync(dir, { recursive: true, force: true });
});
