-- ============================================================================
-- Puts saved page text and pictures back from a backup made by 1_reset.sql.
-- Run look_at_backups.sql first. Supabase Dashboard -> SQL Editor.
--
--   * Uses the OLDEST backup (the one from before your first reset). To use another, write its name below.
--   * Replaces the saved value of the same box. Boxes that are not in the backup are left as they are.
--   * Only Website Content is touched: projects, case studies, enquiries and logins are not.
--   * Entries for boxes the website no longer has are skipped.
-- ============================================================================

BEGIN;

SELECT set_config('app.restore_from', '', true);      -- <-- optional: a backup name, e.g. backup_20261130_231500

DO $restore$
DECLARE
  backup   TEXT := NULLIF(current_setting('app.restore_from', true), '');
  tbl      TEXT;
  restored BIGINT;
BEGIN
  IF backup IS NULL THEN
    SELECT schemaname INTO backup FROM pg_tables
     WHERE schemaname LIKE 'backup\_%' AND tablename IN ('website_content', 'site_content') ORDER BY schemaname LIMIT 1;
  END IF;
  IF backup IS NULL THEN
    RAISE EXCEPTION 'No backup with page text was found.';
  END IF;
  -- a backup made before the tables were renamed still calls the table site_content
  tbl := CASE WHEN to_regclass(format('%I.website_content', backup)) IS NOT NULL THEN 'website_content' ELSE 'site_content' END;
  IF to_regclass(format('%I.%I', backup, tbl)) IS NULL THEN
    RAISE EXCEPTION 'No backup with page text was found.';
  END IF;

  EXECUTE format($q$
    INSERT INTO public.website_content (key, section, type, draft_value, published_value, alt_text, updated_at)
    SELECT key, section, type, published_value, published_value, alt_text, now() FROM %I.%I
     WHERE COALESCE(published_value, '') <> '' AND key = ANY ($1)
    ON CONFLICT (key) DO UPDATE SET draft_value = EXCLUDED.draft_value, published_value = EXCLUDED.published_value,
      alt_text = EXCLUDED.alt_text, updated_at = now() $q$, backup, tbl)
  USING ARRAY[
    'header.brand_logo_light', 'header.favicon', 'header.nav_home',
    'header.nav_about', 'header.nav_methods', 'header.nav_industries', 'header.cta_consultation',
    'header.cta_mobile', 'home.hero.bg_image', 'home.hero.title', 'industries.collab.photo',
    'home.hero.cta_project', 'home.tile.contact_line', 'cases.section.tile_photo', 'cases.section.tile_label',
    'cases.section.tile_line', 'methods.overview.photo', 'hardware.viewer.fallback_response', 'hardware.viewer.fallback_targets', 'hardware.viewer.fallback_interpretation', 'methods.overview.heading', 'methods.overview.desc', 'methods.overview.badge',
    'methods.step1_title', 'methods.step1_desc', 'methods.step2_title', 'methods.step2_desc',
    'methods.step3_title', 'methods.step3_desc', 'methods.step4_title', 'methods.step4_desc',
    'hardware.drone.model_name', 'hardware.drone.description', 'hardware.viewer.fallback_hero', 'hardware.chapter.overview_name',
    'hardware.chapter.overview_eyebrow', 'hardware.chapter.overview_title', 'hardware.chapter.overview_description', 'hardware.chapter.overview_insight',
    'hardware.viewer.value_overview_1', 'hardware.viewer.metric_terrain_size', 'hardware.viewer.value_overview_2', 'hardware.viewer.metric_overview',
    'hardware.viewer.view_site', 'hardware.viewer.fallback_surface', 'hardware.chapter.terrain_name', 'hardware.chapter.terrain_eyebrow',
    'hardware.chapter.terrain_title', 'hardware.chapter.terrain_description', 'hardware.chapter.terrain_insight', 'hardware.chapter.terrain_next',
    'hardware.viewer.value_terrain_1', 'hardware.viewer.metric_frame', 'hardware.viewer.value_terrain_2', 'hardware.viewer.metric_contour',
    'hardware.viewer.pointer_outcrop', 'hardware.viewer.fallback_payload', 'hardware.chapter.acquisition_name', 'hardware.chapter.acquisition_eyebrow',
    'hardware.chapter.acquisition_title', 'hardware.chapter.acquisition_description', 'hardware.chapter.acquisition_insight', 'hardware.chapter.acquisition_next',
    'hardware.viewer.value_acquisition_1', 'hardware.viewer.metric_height', 'hardware.viewer.value_acquisition_2', 'hardware.viewer.metric_line',
    'hardware.viewer.pointer_sensor', 'hardware.viewer.view_sensor', 'hardware.viewer.flight_play', 'hardware.viewer.flight_pause',
    'hardware.viewer.flight_resume', 'hardware.viewer.flight_replay', 'hardware.viewer.flight_restart', 'hardware.viewer.flight_restart_tip',
    'hardware.viewer.flight_label', 'hardware.chapter.response_name', 'hardware.chapter.response_eyebrow', 'hardware.chapter.response_title',
    'hardware.chapter.response_description', 'hardware.chapter.response_insight', 'hardware.chapter.response_next', 'hardware.viewer.value_response_1',
    'hardware.viewer.metric_anomaly', 'hardware.viewer.value_response_2', 'hardware.viewer.metric_spacing', 'hardware.viewer.pointer_response',
    'hardware.viewer.view_anomaly', 'hardware.viewer.legend', 'hardware.viewer.legend_low', 'hardware.viewer.legend_high',
    'hardware.viewer.legend_desc', 'hardware.viewer.tick_low', 'hardware.viewer.tick_mid', 'hardware.viewer.tick_high',
    'hardware.chapter.targets_name', 'hardware.chapter.targets_eyebrow', 'hardware.chapter.targets_title', 'hardware.chapter.targets_description',
    'hardware.chapter.targets_insight', 'hardware.chapter.targets_next', 'hardware.viewer.value_targets_1', 'hardware.viewer.metric_source_1',
    'hardware.viewer.value_targets_2', 'hardware.viewer.metric_source_2', 'hardware.viewer.pointer_source_1', 'hardware.viewer.pointer_source_2',
    'hardware.viewer.view_sources', 'hardware.viewer.source_1', 'hardware.viewer.volume_1', 'hardware.viewer.source_2',
    'hardware.viewer.volume_2', 'hardware.chapter.interpretation_name', 'hardware.chapter.interpretation_eyebrow', 'hardware.chapter.interpretation_title',
    'hardware.chapter.interpretation_description', 'hardware.chapter.interpretation_insight', 'hardware.chapter.interpretation_next', 'hardware.viewer.value_interpretation_1',
    'hardware.viewer.metric_cells', 'hardware.viewer.value_interpretation_2', 'hardware.viewer.metric_cell_size', 'hardware.viewer.reading_1',
    'hardware.viewer.reading_2', 'hardware.viewer.reading_3', 'hardware.viewer.masthead_small', 'hardware.viewer.masthead_title',
    'hardware.viewer.notes_button', 'hardware.viewer.fullscreen', 'hardware.viewer.fullscreen_exit', 'hardware.viewer.start',
    'hardware.viewer.activate_title', 'hardware.viewer.layers_button', 'hardware.viewer.layers_title', 'hardware.viewer.layer_terrain',
    'hardware.viewer.layer_survey', 'hardware.viewer.layer_magnetic', 'hardware.viewer.layer_targets', 'hardware.viewer.layer_geology',
    'hardware.viewer.opacity', 'hardware.viewer.restore', 'hardware.viewer.view_frame', 'hardware.viewer.status_preview',
    'hardware.viewer.status_loading', 'hardware.viewer.status_ready', 'hardware.viewer.status_static', 'hardware.viewer.status_lost',
    'hardware.viewer.loading', 'hardware.viewer.reset_view', 'hardware.viewer.hint_fallback', 'hardware.viewer.hint_inactive',
    'hardware.viewer.hint_loading', 'hardware.viewer.hint_ready', 'hardware.viewer.reset_tip', 'hardware.viewer.timeline_title',
    'hardware.viewer.synthetic', 'hardware.viewer.company', 'hardware.viewer.modal_field_value', 'hardware.viewer.modal_angle_value',
    'hardware.viewer.modal_clearance_value', 'hardware.viewer.modal_sampling_value', 'hardware.viewer.modal_label', 'hardware.viewer.modal_title',
    'hardware.viewer.modal_intro', 'hardware.viewer.modal_calc_title', 'hardware.viewer.modal_calc', 'hardware.viewer.modal_field',
    'hardware.viewer.modal_angle', 'hardware.viewer.modal_clearance', 'hardware.viewer.modal_sampling', 'hardware.viewer.modal_show_title',
    'hardware.viewer.modal_show_1', 'hardware.viewer.modal_show_2', 'hardware.viewer.modal_limits_title', 'hardware.viewer.modal_limits',
    'hardware.viewer.modal_link_notes', 'hardware.viewer.modal_link_data', 'hardware.viewer.modal_link_credits', 'hardware.drone.photo_main',
    'hardware.drone.photo_frame', 'hardware.drone.photo_sensor', 'hardware.drone.photo_avionics', 'hardware.drone.specs',
    'map.headline', 'map.subhead', 'map.filter_all', 'map.label_mining',
    'map.label_defense', 'map.label_env', 'map.recenter', 'map.position_label',
    'map.precision_regional', 'map.precision_local', 'map.precision_exact', 'map.read_study',
    'map.disclaimer', 'map.reference_photo', 'cases.section.heading', 'cases.section.subhead',
    'cases.section.read', 'cases.section.all_photo', 'cases.section.all', 'wizard.header_title',
    'home.hero.cta_text', 'home.hero.cta_contact', 'about.feature_photo', 'about.title',
    'about.subtitle', 'about.story_heading', 'about.story', 'about.mission_heading',
    'about.mission', 'about.mission_points', 'about.sensor_photo', 'about.sensor_caption',
    'about.team_heading', 'about.team_subtitle', 'about.team1_photo', 'about.team1_name',
    'about.team1_role', 'about.team1_bio', 'about.team2_photo', 'about.team2_name',
    'about.team2_role', 'about.team2_bio', 'about.team3_photo', 'about.team3_name',
    'about.team3_role', 'about.team3_bio', 'about.team4_photo', 'about.team4_name',
    'about.team4_role', 'about.team4_bio', 'about.team5_photo', 'about.team5_name',
    'about.team5_role', 'about.team5_bio', 'about.team6_photo', 'about.team6_name',
    'about.team6_role', 'about.team6_bio', 'about.team7_photo', 'about.team7_name',
    'about.team7_role', 'about.team7_bio', 'about.team8_photo', 'about.team8_name',
    'about.team8_role', 'about.team8_bio', 'about.team9_photo', 'about.team9_name',
    'about.team9_role', 'about.team9_bio', 'about.team10_photo', 'about.team10_name',
    'about.team10_role', 'about.team10_bio', 'about.team11_photo', 'about.team11_name',
    'about.team11_role', 'about.team11_bio', 'about.team12_photo', 'about.team12_name',
    'about.team12_role', 'about.team12_bio', 'about.team_order', 'methods.uav_mag.photo',
    'methods.common.title', 'methods.mag.page_title', 'methods.mag.page_overview', 'methods.mag.specs',
    'methods.common.cards_badge', 'methods.mag.card1_title', 'methods.mag.card1_desc', 'methods.mag.card2_title',
    'methods.mag.card2_desc', 'methods.mag.card3_title', 'methods.mag.card3_desc', 'methods.lidar.page_title',
    'methods.lidar.page_overview', 'methods.radiometrics.page_title', 'methods.radiometrics.page_overview', 'methods.common.cta',
    'industries.mining.photo', 'industries.mining.title', 'industries.mining.accent_photo', 'industries.mining.overview',
    'industries.mining.nav_label', 'industries.mining.highlight', 'industries.mining.cta', 'industries.defense.photo',
    'industries.defense.title', 'industries.defense.accent_photo', 'industries.defense.overview', 'industries.defense.nav_label',
    'industries.defense.highlight', 'industries.defense.cta', 'industries.env.photo', 'industries.env.title',
    'industries.env.accent_photo', 'industries.env.overview', 'industries.env.nav_label', 'industries.env.highlight',
    'industries.env.cta', 'cases.page.related', 'cases.page.related_text', 'cases.section.badge',
    'cases.page.title', 'cases.page.intro', 'cases.media.headline', 'cases.media.summary',
    'cases.media.link_label', 'cases.media.link_url', 'cases.filter_all', 'cases.filter_mining',
    'cases.filter_defense', 'cases.filter_env', 'cases.notice_loading', 'cases.notice_error',
    'cases.notice_missing', 'cases.notice_empty', 'cases.article.back', 'cases.article.image_credit',
    'cases.article.fact_organization', 'cases.article.fact_sector', 'cases.article.fact_method', 'cases.article.fact_tags',
    'cases.article.fact_location', 'cases.article.fact_date', 'cases.article.fact_altitude', 'cases.article.fact_sensor',
    'cases.article.fact_attribution', 'industries.common.challenge_heading', 'industries.common.solution_heading', 'industries.common.results_heading',
    'industries.common.value_heading', 'cases.article.limits', 'cases.article.slider_photo', 'cases.article.slider_heatmap',
    'cases.article.map_caption', 'wizard.banner_photo', 'wizard.page_label', 'wizard.page_title',
    'wizard.subtitle', 'wizard.step1_label', 'wizard.step2_label', 'wizard.step3_label',
    'wizard.step4_label', 'wizard.step_counter', 'wizard.optional', 'wizard.back',
    'wizard.continue', 'wizard.send', 'wizard.submitting', 'wizard.uploading',
    'wizard.restored', 'wizard.start_over', 'wizard.error_name', 'wizard.error_email',
    'wizard.error_email_invalid', 'wizard.error_organization', 'wizard.error_industry', 'wizard.error_domain',
    'wizard.error_objective', 'wizard.error_location', 'wizard.error_timeline', 'wizard.error_incomplete',
    'wizard.step1_title', 'wizard.step1_blurb', 'wizard.name_label', 'wizard.name_placeholder',
    'wizard.email_label', 'wizard.email_placeholder', 'wizard.phone_label', 'wizard.job_label',
    'wizard.job_placeholder', 'wizard.organization_label', 'wizard.organization_placeholder', 'wizard.website_label',
    'wizard.website_placeholder', 'wizard.step2_title', 'wizard.step2_blurb', 'wizard.industry_label',
    'wizard.industry_placeholder', 'wizard.industry_1', 'wizard.industry_2', 'wizard.industry_3',
    'wizard.industry_4', 'wizard.project_name_label', 'wizard.location_label', 'wizard.location_hint',
    'wizard.objective_label', 'wizard.description_hint', 'wizard.step3_title', 'wizard.step3_blurb',
    'wizard.services_label', 'wizard.service_1', 'wizard.service_2', 'wizard.service_3',
    'wizard.service_4', 'wizard.service_5', 'wizard.service_6', 'wizard.timeline_label',
    'wizard.timeline_placeholder', 'wizard.timeline_1', 'wizard.timeline_2', 'wizard.timeline_3',
    'wizard.date_label', 'wizard.budget_label', 'wizard.budget_placeholder', 'wizard.budget_1',
    'wizard.budget_2', 'wizard.budget_3', 'wizard.budget_4', 'wizard.budget_5',
    'wizard.budget_6', 'wizard.datasets_label', 'wizard.step4_title', 'wizard.step4_blurb',
    'wizard.file_label', 'wizard.file_help', 'wizard.file_drag', 'wizard.file_browse',
    'wizard.file_dropping', 'wizard.file_rules', 'wizard.message_label', 'wizard.contact_method_label',
    'wizard.contact_none', 'wizard.contact_1', 'wizard.contact_2', 'wizard.contact_3',
    'wizard.consent_text', 'wizard.consent_note', 'wizard.success_title', 'wizard.success_thanks',
    'wizard.success_message', 'wizard.success_file', 'wizard.reference_label', 'wizard.reference_note',
    'wizard.another', 'procedures.photo', 'procedures.title', 'procedures.intro',
    'procedures.cta', 'procedures.framework_heading', 'procedures.framework_text', 'procedures.methods_heading',
    'procedures.methods_subtitle', 'procedures.method1_title', 'procedures.method1_desc', 'procedures.method2_title',
    'procedures.method2_desc', 'procedures.method3_title', 'procedures.method3_desc', 'procedures.method_link',
    'procedures.timeline_title', 'procedures.timeline_desc', 'procedures.step_word', 'procedures.team_heading',
    'procedures.client_heading', 'procedures.outputs_heading', 'procedures.step1_title', 'procedures.step1_duration',
    'procedures.step1_status', 'procedures.step1_summary', 'procedures.step1_team', 'procedures.step1_client',
    'procedures.step1_outputs', 'procedures.step2_title', 'procedures.step2_duration', 'procedures.step2_status',
    'procedures.step2_summary', 'procedures.step2_team', 'procedures.step2_client', 'procedures.step2_outputs',
    'procedures.step3_title', 'procedures.step3_duration', 'procedures.step3_status', 'procedures.step3_summary',
    'procedures.step3_team', 'procedures.step3_client', 'procedures.step3_outputs', 'procedures.step4_title',
    'procedures.step4_duration', 'procedures.step4_status', 'procedures.step4_summary', 'procedures.step4_team',
    'procedures.step4_client', 'procedures.step4_outputs', 'procedures.step5_title', 'procedures.step5_duration',
    'procedures.step5_status', 'procedures.step5_summary', 'procedures.step5_team', 'procedures.step5_client',
    'procedures.step5_outputs', 'footer.cert_badge', 'footer.partner_badge',
    'footer.link_cases', 'footer.link_mining', 'footer.link_defense', 'footer.link_env',
    'footer.link_admin', 'footer.link_contact', 'header.brand_name', 'footer.brand',
    'footer.details', 'footer.copyright', 'seo.home.title', 'seo.home.description',
    'seo.about.title', 'seo.about.description', 'seo.procedures.title', 'seo.procedures.description',
    'seo.methods.title', 'seo.methods.description', 'seo.method-uav-mag.title', 'seo.method-uav-mag.description',
    'seo.method-lidar.title', 'seo.method-lidar.description', 'seo.method-radiometrics.title', 'seo.method-radiometrics.description',
    'seo.client-mining.title', 'seo.client-mining.description', 'seo.client-defense.title', 'seo.client-defense.description',
    'seo.client-env.title', 'seo.client-env.description', 'seo.case-studies.title', 'seo.case-studies.description',
    'seo.contact.title', 'seo.contact.description'
  ]::TEXT[];

  GET DIAGNOSTICS restored = ROW_COUNT;
  RAISE NOTICE 'Restored % box(es) from %.', restored, backup;
END $restore$;

COMMIT;

SELECT key, CASE WHEN type = 'image' THEN '[picture]' ELSE published_value END AS now_showing FROM public.website_content ORDER BY key;
