PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS quizzes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  share_token TEXT NOT NULL UNIQUE,
  result_token TEXT NOT NULL UNIQUE,
  self_answers TEXT NOT NULL CHECK(json_valid(self_answers)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  device_hash TEXT NOT NULL,
  answers TEXT NOT NULL CHECK(json_valid(answers)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(quiz_id, device_hash)
);
CREATE INDEX IF NOT EXISTS idx_quizzes_share ON quizzes(share_token);
CREATE INDEX IF NOT EXISTS idx_quizzes_result ON quizzes(result_token);
CREATE INDEX IF NOT EXISTS idx_responses_quiz ON responses(quiz_id);
