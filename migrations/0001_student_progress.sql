-- Islamic Learning Hub: student identity and cloud progress
CREATE TABLE IF NOT EXISTS students (
  telegram_id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'om' CHECK(language IN ('om','ar')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS learning_progress (
  telegram_id TEXT PRIMARY KEY REFERENCES students(telegram_id) ON DELETE CASCADE,
  completed_json TEXT NOT NULL DEFAULT '[]',
  bookmarks_json TEXT NOT NULL DEFAULT '[]',
  quiz_best INTEGER NOT NULL DEFAULT 0 CHECK(quiz_best BETWEEN 0 AND 100),
  quiz_score INTEGER NOT NULL DEFAULT 0 CHECK(quiz_score BETWEEN 0 AND 100),
  dhikr INTEGER NOT NULL DEFAULT 0 CHECK(dhikr BETWEEN 0 AND 33),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_students_updated_at ON students(updated_at);
