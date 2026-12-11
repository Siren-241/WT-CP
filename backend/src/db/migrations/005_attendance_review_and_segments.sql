ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS needs_hr_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS hr_review_reason TEXT,
  ADD COLUMN IF NOT EXISTS resume_count INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS attendance_sessions_hr_review_idx
  ON attendance_sessions (needs_hr_review, attendance_date DESC);
