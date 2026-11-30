CREATE TABLE IF NOT EXISTS holidays (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holiday_date DATE NOT NULL UNIQUE,
  description VARCHAR(200) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  CREATE TYPE leave_type_enum AS ENUM ('SICK', 'ANNUAL', 'CASUAL', 'UNPAID');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END
$$;

CREATE TABLE IF NOT EXISTS employee_leaves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_code VARCHAR(50) NOT NULL
    REFERENCES employees(employee_code) ON DELETE CASCADE,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  leave_type leave_type_enum NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT employee_leaves_valid_date_range CHECK (start_date <= end_date)
);

CREATE INDEX IF NOT EXISTS employee_leaves_employee_dates_idx
  ON employee_leaves (employee_code, start_date, end_date);

DO $$
BEGIN
  IF to_regclass('public.factory_holidays') IS NOT NULL THEN
    INSERT INTO holidays (holiday_date, description)
    SELECT holiday_date, description
    FROM factory_holidays
    ON CONFLICT (holiday_date) DO NOTHING;
  END IF;
END
$$;
