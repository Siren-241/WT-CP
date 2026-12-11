-- 006_default_department.sql
-- Ensure the non-deletable system "Default department" exists so employees
-- from deleted departments are automatically reassigned instead of orphaned.

INSERT INTO departments (
  department_code,
  name,
  is_mobile_enabled,
  created_at,
  updated_at
)
VALUES (
  'DEFAULT',
  'Default department',
  false,
  NOW(),
  NOW()
)
ON CONFLICT (department_code) DO UPDATE
SET name = 'Default department',
    updated_at = NOW();
