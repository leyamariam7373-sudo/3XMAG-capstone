-- ============================================================================
-- Shows the page text and pictures saved in each backup made by 1_reset.sql. It changes nothing.
-- Supabase Dashboard -> SQL Editor.
-- ============================================================================

DROP TABLE IF EXISTS pg_temp.found;
CREATE TEMP TABLE found (backup TEXT, box TEXT, saved TEXT, saved_on TIMESTAMPTZ);

DO $$
DECLARE b TEXT; t TEXT;
BEGIN
  FOR b, t IN SELECT schemaname, tablename FROM pg_tables WHERE schemaname LIKE 'backup\_%' AND tablename IN ('website_content', 'site_content') ORDER BY 1 LOOP
    EXECUTE format($q$
      INSERT INTO found
      SELECT %L, key, CASE WHEN type = 'image' THEN '[picture]' ELSE published_value END, updated_at
        FROM %I.%I WHERE COALESCE(published_value, '') <> '' $q$, b, b, t);
  END LOOP;
END $$;

SELECT * FROM found ORDER BY backup, box;
