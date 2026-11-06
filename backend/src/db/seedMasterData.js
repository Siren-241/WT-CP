import dotenv from 'dotenv';
dotenv.config();
import connectDB, { query } from './index.js';

async function seed() {
  await connectDB();

  console.log("Seeding departments...");
  await query(`
    INSERT INTO departments (department_code, name, is_mobile_enabled)
    VALUES 
      ('HR001', 'HR Department', true),
      ('IT001', 'IT Department', true),
      ('FA001', 'Factory Department', false)
    ON CONFLICT (department_code) DO NOTHING;
  `);

  console.log("Seeding shifts...");
  await query(`
    INSERT INTO shifts (shift_name, start_time, end_time, scheduled_duration_minutes, break_duration_minutes, grace_period_minutes, ot_limit_buffer_minutes)
    SELECT s.shift_name, s.start_time::time, s.end_time::time, s.dur, s.brk, s.grace, s.ot
    FROM (
      VALUES 
        ('Morning Shift', '06:00:00', '14:00:00', 480, 60, 15, 30),
        ('Evening Shift', '14:00:00', '22:00:00', 480, 60, 15, 30),
        ('Night Shift', '22:00:00', '06:00:00', 480, 60, 15, 30)
    ) AS s(shift_name, start_time, end_time, dur, brk, grace, ot)
    WHERE NOT EXISTS (
      SELECT 1 FROM shifts WHERE shifts.shift_name = s.shift_name
    );
  `);

  const depts = await query("SELECT department_code, name FROM departments");
  const shifts = await query("SELECT id, shift_name FROM shifts");
  console.log("Current departments in DB:", depts.rows);
  console.log("Current shifts in DB:", shifts.rows);
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
