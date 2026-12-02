-- ============================================================================
-- STEP 2 of 3: the website's starting information.
-- Supabase Dashboard -> SQL Editor, after 1_setup.sql. Safe to run again: existing rows are never overwritten.
--
--   * The four map categories.
--   * The three projects with their pins and case studies, as published on the website.
--
-- Page text needs no rows: the website shows its built-in wording until you change it under Website Content.
-- The three projects start Active with NO approval, owner or review dates filled in. The admin shows them as
-- "not approved" and "record incomplete"; complete each one before you next save it.
-- ============================================================================

BEGIN;

INSERT INTO public.project_categories (id, name, color) VALUES
  ('cat_collaboration', 'Cross-sector & Research', '#A78BFA'),
  ('cat_defense', 'Defence', '#FF5C6C'),
  ('cat_environmental', 'Environmental Monitoring', '#3DE0FF'),
  ('cat_mining', 'Mining & Energy', '#FFC247')
ON CONFLICT (id) DO NOTHING;

-- these three are already public, so they are loaded without the approval and ownership checks
ALTER TABLE public.map_projects DISABLE TRIGGER projects_approval;
ALTER TABLE public.map_projects DISABLE TRIGGER projects_governance;

INSERT INTO public.map_projects
  (id, title, category_id, method, location, location_precision, latitude, longitude, public_summary, case_study_type, slug, challenge, methodology, results, cover_image, cover_alt, featured, state, links)
VALUES
  ('p1',
   'Veracruz Basin: aeromagnetic investigation',
   'cat_mining',
   'UAV magnetometry',
   'Veracruz Basin, Mexico',
   'regional',
   19.1738,
   -96.1342,
   'Veracruz Basin, Mexico — Aeromagnetic mapping to support geological interpretation.',
   'article',
   'veracruz-basin-aeromagnetic-investigation',
   'What magnetic patterns could inform geological interpretation and further exploration?',
   'A UAV aeromagnetic survey collected triaxial measurements, which were processed into mapped magnetic products.',
   E'The interpretation identified elongated and localised responses, with features consistent with possible structural boundaries and intrusive source geometries.\n\nValue: The study provided a basis for targeted follow-up and integration with geological information. Magnetic results alone did not establish the presence or economic value of a resource.',
   '/sector-mining.png',
   'Illustrative image for Veracruz Basin: aeromagnetic investigation',
   FALSE,
   'active',
   '[]'::jsonb),
  ('p2',
   'Mer Bleue: UAV magnetic anomaly pilot',
   'cat_defense',
   'UAV magnetometry',
   'Mer Bleue, Ottawa, Canada',
   'regional',
   45.39,
   -75.49,
   'Mer Bleue, Ottawa — UAV magnetic surveying to investigate potential UXO-related anomalies.',
   'article',
   'mer-bleue-uav-magnetic-anomaly-pilot',
   'Could UAV magnetometry help investigate potential UXO-related anomalies in sensitive wetland terrain?',
   'A UAV-mounted triaxial magnetometer collected field measurements for regional and more detailed magnetic mapping.',
   E'The pilot identified localised responses considered relevant for further investigation in the context of historical range activity.\n\nValue: Results supported priorities for specialist follow-up and further validation. They did not confirm every source as UXO, certify the site safe or replace ground-truthing.',
   '/sector-defense.png',
   'Illustrative image for Mer Bleue: UAV magnetic anomaly pilot',
   TRUE,
   'active',
   '[{"url":"https://carleton.ca/news/story/3xmag-drones-mer-bleue-bog/","label":"Read the Carleton News feature"}]'::jsonb),
  ('p3',
   'Querétaro: hydrological-resource assessment',
   'cat_environmental',
   'UAV magnetometry',
   'Querétaro, Mexico',
   'regional',
   20.5888,
   -100.3899,
   'Querétaro, Mexico — Geophysical interpretation supporting hydrological assessment.',
   'article',
   'queretaro-hydrological-resource-assessment',
   'Could subsurface interpretation help assess locations for further recharge-site investigation?',
   'UAV aeromagnetic observations were interpreted to assess geological and sediment-related contrasts along a stream corridor.',
   E'The study interpreted areas with contrasting subsurface conditions and identified priorities for additional investigation.\n\nValue: The findings supported follow-up planning before engineering design. Magnetic data did not directly measure water availability, porosity or recharge performance.',
   '/sector-env.png',
   'Illustrative image for Querétaro: hydrological-resource assessment',
   FALSE,
   'active',
   '[]'::jsonb)
ON CONFLICT DO NOTHING;

ALTER TABLE public.map_projects ENABLE TRIGGER projects_approval;
ALTER TABLE public.map_projects ENABLE TRIGGER projects_governance;

COMMIT;
