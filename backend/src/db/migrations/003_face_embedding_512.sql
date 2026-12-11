-- Upgrade employees.face_embedding column to 512-dimensional vector for InsightFace ArcFace (w600k_r50)
DO $$
DECLARE
  col_type TEXT;
BEGIN
  SELECT format_type(a.atttypid, a.atttypmod)
    INTO col_type
    FROM pg_attribute a
   WHERE a.attrelid = 'employees'::regclass
     AND a.attname = 'face_embedding'
     AND NOT a.attisdropped;

  IF col_type IS NULL THEN
    ALTER TABLE employees ADD COLUMN face_embedding vector(512);
  ELSIF col_type <> 'vector(512)' THEN
    -- Clear legacy 128-d placeholder vectors before changing dimension to 512
    UPDATE employees SET face_embedding = NULL WHERE face_embedding IS NOT NULL;
    ALTER TABLE employees ALTER COLUMN face_embedding TYPE vector(512);
  END IF;
END
$$;
