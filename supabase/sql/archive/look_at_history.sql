-- ============================================================================
-- Shows every wording that was ever published from Website Content, including publishes made before a reset
-- (from the backups made by 1_reset.sql). It changes nothing. Supabase Dashboard -> SQL Editor.
--
-- One line per box and wording, newest first within each box. To bring a wording back, copy it into that box in
-- Website Content and press Publish Live.
-- ============================================================================

DROP TABLE IF EXISTS pg_temp.history;
CREATE TEMP TABLE history (box TEXT, wording TEXT, published_on TIMESTAMPTZ);

DO $$
DECLARE s TEXT; t TEXT;
BEGIN
  FOR s, t IN SELECT schemaname, tablename FROM pg_tables
            WHERE tablename IN ('website_content_history', 'content_revisions') AND (schemaname = 'public' OR schemaname LIKE 'backup\_%') ORDER BY 1 LOOP
    EXECUTE format($q$
      INSERT INTO history
      SELECT item.key, COALESCE(item.value->>'draft', item.value->>'published'), r.created_at
        FROM %I.%I r
        CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(r.snapshot) = 'object' THEN r.snapshot ELSE '{}' END) AS part
        CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(part.value) = 'object' THEN part.value ELSE '{}' END) AS item
       WHERE jsonb_typeof(item.value) = 'object' AND COALESCE(item.value->>'type', '') <> 'image' $q$, s, t);
  END LOOP;
END $$;

SELECT box, wording, max(published_on) AS last_published
  FROM history
 WHERE COALESCE(wording, '') <> '' AND wording NOT LIKE 'data:%'
 GROUP BY box, wording
 ORDER BY box, last_published DESC;
