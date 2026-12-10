-- Samay schema, version 3. Dates are local calendar days as 'YYYY-MM-DD'.

CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL DEFAULT '',
  role        TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'pro')),
  lang        TEXT NOT NULL DEFAULT 'hi' CHECK (lang IN ('hi', 'en')),
  onboarded   INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS otp_codes (
  email       TEXT PRIMARY KEY,
  code_hash   TEXT NOT NULL,
  expires_at  INTEGER NOT NULL,
  sent_at     INTEGER NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);

-- Module 5, Rule of 3: at most 3 big tasks per day (enforced in the API).
CREATE TABLE IF NOT EXISTS tasks (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date        TEXT NOT NULL,
  name        TEXT NOT NULL,
  urgent      INTEGER NOT NULL CHECK (urgent IN (0, 1)),
  important   INTEGER NOT NULL CHECK (important IN (0, 1)),
  done        INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS tasks_user_date ON tasks (user_id, date);

-- Activities 1, 2, 10: one row per logged hour.
CREATE TABLE IF NOT EXISTS hour_logs (
  user_id       INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date          TEXT NOT NULL,
  hour          INTEGER NOT NULL CHECK (hour BETWEEN 0 AND 23),
  task          TEXT NOT NULL DEFAULT '',
  urgent        TEXT NOT NULL DEFAULT '' CHECK (urgent IN ('', 'Y', 'N')),
  important     TEXT NOT NULL DEFAULT '' CHECK (important IN ('', 'Y', 'N')),
  energy        TEXT NOT NULL DEFAULT '' CHECK (energy IN ('', 'High', 'Medium', 'Low')),
  productivity  TEXT NOT NULL DEFAULT '' CHECK (productivity IN ('', 'Productive', 'Neutral', 'Not Productive')),
  PRIMARY KEY (user_id, date, hour)
);

-- Custom slot times from a day onwards. ends = JSON list of the 24 slot end minutes.
CREATE TABLE IF NOT EXISTS slot_times (
  user_id  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date     TEXT NOT NULL,
  ends     TEXT NOT NULL,
  PRIMARY KEY (user_id, date)
);

-- Activities 3, 10: SMART goals.
CREATE TABLE IF NOT EXISTS goals (
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('primary', 'balance')),
  main        TEXT NOT NULL DEFAULT '',
  s           TEXT NOT NULL DEFAULT '',
  m           TEXT NOT NULL DEFAULT '',
  a           TEXT NOT NULL DEFAULT '',
  r           TEXT NOT NULL DEFAULT '',
  t           TEXT NOT NULL DEFAULT '',
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, kind)
);

-- Activity 4: distraction tracker.
CREATE TABLE IF NOT EXISTS thoughts (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  text        TEXT NOT NULL,
  type        INTEGER NOT NULL DEFAULT 2 CHECK (type BETWEEN 0 AND 6),
  action      INTEGER NOT NULL DEFAULT 4 CHECK (action BETWEEN 0 AND 4),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS thoughts_user ON thoughts (user_id, created_at);

-- Activity 10: weekly schedule. Rows exist only once the user edits; until then the
-- API returns the role's default template.
CREATE TABLE IF NOT EXISTS week_plan (
  user_id   INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  day       INTEGER NOT NULL CHECK (day BETWEEN 0 AND 6),
  slot      INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 7),
  category  INTEGER NOT NULL CHECK (category BETWEEN 0 AND 8),
  PRIMARY KEY (user_id, day, slot)
);

CREATE TABLE IF NOT EXISTS ideal_dist (
  user_id   INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  category  INTEGER NOT NULL CHECK (category BETWEEN 0 AND 8),
  pct       INTEGER NOT NULL CHECK (pct BETWEEN 0 AND 100),
  PRIMARY KEY (user_id, category)
);

-- The weekly schedule as saved by the app: goal names, blocks per day and ideal percentages.
-- A NULL column follows the role's defaults. Replaces week_plan and ideal_dist.
CREATE TABLE IF NOT EXISTS week_config (
  user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  cats    TEXT,
  plan    TEXT,
  ideal   TEXT
);

-- What the user means to do on a day: a JSON list of {start, end, task}.
CREATE TABLE IF NOT EXISTS day_plans (
  user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date    TEXT NOT NULL,
  items   TEXT NOT NULL,
  PRIMARY KEY (user_id, date)
);

-- Activity 5: procrastination questions.
CREATE TABLE IF NOT EXISTS quiz_answers (
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  question    INTEGER NOT NULL CHECK (question BETWEEN 0 AND 4),
  answer      TEXT NOT NULL CHECK (answer IN ('Y', 'N')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, question)
);

-- Module 2: four-energy check, per day. item = '<energy 0-3>-<question 0-2>'.
CREATE TABLE IF NOT EXISTS energy_checks (
  user_id  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date     TEXT NOT NULL,
  item     TEXT NOT NULL CHECK (item GLOB '[0-3]-[0-2]'),
  PRIMARY KEY (user_id, date, item)
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  module   INTEGER NOT NULL CHECK (module BETWEEN 0 AND 4),
  read_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, module)
);

CREATE TABLE IF NOT EXISTS technique_practice (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date       TEXT NOT NULL,
  technique  INTEGER NOT NULL CHECK (technique BETWEEN 0 AND 8),
  PRIMARY KEY (user_id, date, technique)
);

-- Module 4: completed Pomodoro work blocks.
CREATE TABLE IF NOT EXISTS focus_sessions (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  date        TEXT NOT NULL,
  mode        TEXT NOT NULL CHECK (mode IN ('classic', 'long')),
  minutes     INTEGER NOT NULL CHECK (minutes BETWEEN 1 AND 180),
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
  user_id        INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  social_limit   INTEGER NOT NULL DEFAULT 45 CHECK (social_limit BETWEEN 0 AND 600),
  pomodoro_mode  TEXT CHECK (pomodoro_mode IN ('classic', 'long'))
);

-- Topics to get through under each goal: a JSON list of {goal, title, done?}.
CREATE TABLE IF NOT EXISTS topic_lists (
  user_id INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  items   TEXT NOT NULL
);
