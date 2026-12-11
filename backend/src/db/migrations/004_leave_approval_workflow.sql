DO $$
BEGIN
  CREATE TYPE leave_status_enum AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

-- Existing rows created prior to the review workflow are treated as APPROVED;
-- new requests default to PENDING.
ALTER TABLE employee_leaves
  ADD COLUMN IF NOT EXISTS status leave_status_enum NOT NULL DEFAULT 'APPROVED';

ALTER TABLE employee_leaves
  ALTER COLUMN status SET DEFAULT 'PENDING';

ALTER TABLE employee_leaves
  ADD COLUMN IF NOT EXISTS reason TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by VARCHAR(50) REFERENCES employees(employee_code) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS review_note TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS employee_leaves_status_idx
  ON employee_leaves (status, start_date);
