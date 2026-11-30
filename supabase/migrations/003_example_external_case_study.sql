-- ============================================================================
-- Example of an "External report link" case study: the Carleton News feature on the Mer Bleue pilot.
-- Run AFTER 002_project_workflow.sql, in the Supabase SQL Editor. Safe to run again: it is only added once.
--
-- These are the same values an admin would type under  Admin -> Case Studies -> New Case Study -> External report link.
-- The article is linked, not copied: the cover is the website's own image, not a photograph from the article.
-- To take it off the website later, open it under Case Studies and press Archive or Remove.
-- ============================================================================

INSERT INTO public.case_studies (id, slug, mode, title, tag, sector, organization, summary, external_url,
                                 cover_image, cover_alt, featured, status)
VALUES (
  'cs_carleton_news',
  'mer-bleue-pilot-carleton-news',
  'external',
  '3XMAG’s Mer Bleue pilot featured by Carleton News.',
  'Media reference',
  (SELECT id FROM public.categories WHERE id = 'cat_defense'),
  'Carleton News',
  'Read about the field investigation and the development of UAV-enabled geophysics.',
  'https://carleton.ca/news/story/3xmag-drones-mer-bleue-bog/',
  '/about-drone-field.png',
  'UAV survey aircraft over natural terrain',
  FALSE,
  'draft'
)
ON CONFLICT (id) DO NOTHING;

-- Publish it the first time only (an admin who later archives or removes it keeps that choice).
SELECT public.publish_case_study(id)
  FROM public.case_studies
 WHERE id = 'cs_carleton_news' AND status = 'draft' AND published_at IS NULL AND created_at > now() - interval '1 minute';
