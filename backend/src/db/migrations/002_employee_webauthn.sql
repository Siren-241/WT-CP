CREATE TABLE IF NOT EXISTS employee_webauthn_credentials (
  credential_id TEXT PRIMARY KEY,
  employee_code VARCHAR(50) NOT NULL REFERENCES employees(employee_code) ON DELETE CASCADE,
  user_handle BYTEA NOT NULL,
  public_key BYTEA NOT NULL,
  signature_counter BIGINT NOT NULL DEFAULT 0 CHECK (signature_counter >= 0),
  transports TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  device_type VARCHAR(16) NOT NULL DEFAULT 'singleDevice'
    CHECK (device_type IN ('singleDevice', 'multiDevice')),
  backed_up BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_used_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS employee_webauthn_credentials_employee_uidx
  ON employee_webauthn_credentials (employee_code);

CREATE TABLE IF NOT EXISTS webauthn_challenges (
  id UUID PRIMARY KEY,
  challenge TEXT NOT NULL,
  purpose VARCHAR(20) NOT NULL
    CHECK (purpose IN ('REGISTRATION', 'AUTHENTICATION')),
  employee_code VARCHAR(50) REFERENCES employees(employee_code) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

DO $$
DECLARE
  employee_primary_key TEXT;
BEGIN
  SELECT constraint_row.conname
    INTO employee_primary_key
    FROM pg_constraint AS constraint_row
   WHERE constraint_row.conrelid = 'webauthn_challenges'::regclass
     AND constraint_row.contype = 'p'
     AND pg_get_constraintdef(constraint_row.oid) LIKE '%employee_code%';

  IF employee_primary_key IS NOT NULL THEN
    EXECUTE format(
      'ALTER TABLE webauthn_challenges DROP CONSTRAINT %I',
      employee_primary_key
    );
  END IF;
END
$$;

ALTER TABLE webauthn_challenges
  DROP CONSTRAINT IF EXISTS webauthn_challenges_purpose_check;
UPDATE webauthn_challenges
  SET purpose = CASE lower(purpose)
    WHEN 'registration' THEN 'REGISTRATION'
    WHEN 'attendance' THEN 'AUTHENTICATION'
    ELSE purpose
  END;
ALTER TABLE webauthn_challenges
  ADD CONSTRAINT webauthn_challenges_purpose_check
  CHECK (purpose IN ('REGISTRATION', 'AUTHENTICATION'));

ALTER TABLE webauthn_challenges
  ADD COLUMN IF NOT EXISTS id UUID;
ALTER TABLE webauthn_challenges
  ALTER COLUMN employee_code DROP NOT NULL;
ALTER TABLE webauthn_challenges
  ALTER COLUMN id SET DEFAULT gen_random_uuid();
UPDATE webauthn_challenges
  SET id = gen_random_uuid()
  WHERE id IS NULL;
ALTER TABLE webauthn_challenges
  ALTER COLUMN id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS webauthn_challenges_id_uidx
  ON webauthn_challenges (id);

CREATE INDEX IF NOT EXISTS webauthn_challenges_expiry_idx
  ON webauthn_challenges (expires_at);
