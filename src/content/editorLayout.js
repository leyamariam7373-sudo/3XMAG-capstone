/**
 * Where every field sits in the Website Content editor: one sidebar entry per page, one tab per part of that page (top
 * to bottom), and inside a tab a box per group with the picture and the words that appear together.
 * This changes only the editor. Saved content is stored by field name, so moving a field never loses anything.
 *
 * A tab: { id, label, route, anchor, firstCase?, groups: [[box title, [field names]]] }
 * route + anchor is where the live preview goes. A picture goes in the same box as the words it appears with.
 * Every field belongs to exactly one tab; "+name" shows it in another box too (both edit the same saved value).
 */
import { VIEWER_TEXT, viewerKey } from './viewerText.js';

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const each = (prefix, names) => names.map((name) => `${prefix}${name}`);
const tab = (id, label, route, anchor, groups, extra = {}) => ({ id, label, route, anchor, groups, ...extra });

const viewerGroups = (titles) => titles.map((title) => [title, VIEWER_TEXT.filter((v) => v[1] === title).map((v) => viewerKey(v[0]))]);

const BACKUP_PICTURE = { overview: 'fallback_hero', terrain: 'fallback_surface', acquisition: 'fallback_payload', response: 'fallback_response', targets: 'fallback_targets', interpretation: 'fallback_interpretation' };

// The captions, figures, pointers and buttons that appear on each story step ("+name": also used by an earlier step).
const figures = (id, first, second) => [`value_${id}_1`, first, `value_${id}_2`, second];
const STEP_WORDING = {
  overview: [...figures('overview', 'metric_terrain_size', 'metric_overview'), 'view_site'],
  terrain: [...figures('terrain', 'metric_frame', 'metric_contour'), 'pointer_outcrop', '+view_site'],
  acquisition: [...figures('acquisition', 'metric_height', 'metric_line'), 'pointer_sensor', 'view_sensor', 'flight_play', 'flight_pause', 'flight_resume', 'flight_replay', 'flight_restart', 'flight_restart_tip', 'flight_label'],
  response: [...figures('response', 'metric_anomaly', 'metric_spacing'), 'pointer_response', 'view_anomaly', 'legend', 'legend_low', 'legend_high', 'legend_desc', 'tick_low', 'tick_mid', 'tick_high'],
  targets: [...figures('targets', 'metric_source_1', 'metric_source_2'), 'pointer_source_1', 'pointer_source_2', 'view_sources', 'source_1', 'volume_1', 'source_2', 'volume_2'],
  interpretation: [...figures('interpretation', 'metric_cells', 'metric_cell_size'), '+view_site', 'reading_1', 'reading_2', 'reading_3'],
};


export function editorLayout({ chapters, teamKeys }) {
  const industry = (id, label) => tab(id, label, `client-${id}`, 'client-page', [
    ['Banner photo and headline', [`industries.${id}.photo`, `industries.${id}.title`]],
    ['Page text and side photo', each(`industries.${id}.`, ['accent_photo', 'overview'])],
    ['Bottom button', [`industries.${id}.cta`]],
    ['Menu and tile text', each(`industries.${id}.`, ['nav_label', 'highlight'])],
  ]);

  return [
    {
      id: 'header', label: 'Header & menu',
      tabs: [
        tab('logos', 'Logos', 'home', 'top', [
          ['Logo (top bar, phone menu and footer) and name', ['header.brand_logo_light', '+header.brand_name']],
          ['Browser tab icon', ['header.favicon']],
        ]),
        tab('menu', 'Menu', 'home', 'top', [
          ['Menu links', each('header.', ['nav_home', 'nav_about', 'nav_methods', 'nav_industries'])],
          ['Contact button', ['header.cta_consultation']],
          ['Phone menu', each('header.', ['cta_mobile'])],
        ]),
      ],
    },
    {
      id: 'home', label: 'Home page',
      tabs: [
        tab('hero', 'Top banner', 'home', 'hero', [['Banner photo and headline', ['home.hero.bg_image', 'home.hero.title']]]),
        tab('tiles', 'Tiles', 'home', 'industries', [
          ['Tile 1', ['industries.collab.photo', 'home.hero.cta_project', 'home.tile.contact_line']],
          ['Tile 2', ['cases.section.tile_photo', 'cases.section.tile_label', 'cases.section.tile_line']],
          ...['mining', 'defense', 'env'].map((id, i) => [`Tile ${3 + i}`, [`+industries.${id}.photo`, `+industries.${id}.nav_label`, `+industries.${id}.highlight`]]),
        ]),
        tab('steps', 'How we work', 'home', 'methods', [
          ['Heading, paragraph and photo', ['methods.overview.heading', 'methods.overview.desc', 'methods.overview.photo']],
          ['Small label', ['methods.overview.badge']],
          ...range(4).map((n) => [`Step ${n}`, [`methods.step${n}_title`, `methods.step${n}_desc`]]),
        ]),
        tab('viewer', '3D viewer: screens', 'home', 'drone', [
          ['Section heading', ['hardware.drone.model_name', 'hardware.drone.description']],
          // each backup picture sits with the first step it stands in for
          ...chapters.map(([id, name], i) => [`Screen ${i + 1}: ${name}`, [
            ...(BACKUP_PICTURE[id] ? [`hardware.viewer.${BACKUP_PICTURE[id]}`] : []),
            ...each(`hardware.chapter.${id}_`, ['name', 'eyebrow', 'title', 'description', 'insight', ...(id === 'overview' ? [] : ['next'])]),
            ...STEP_WORDING[id].map((entry) => (entry.startsWith('+') ? `+${viewerKey(entry.slice(1))}` : viewerKey(entry))),
          ]]),
        ]),
        tab('viewer-controls', '3D viewer: controls', 'home', 'drone', [
          ...viewerGroups(['Top bar', 'Start and preview', 'Layers panel', 'Status and hints', 'Bottom bar', 'Model notes window']),
        ]),
        tab('aircraft', 'Aircraft photos & specs', 'home', 'drone', [
          ['Aircraft photos', each('hardware.drone.', ['photo_main', 'photo_frame', 'photo_sensor', 'photo_avionics'])],
          ['Specifications', ['hardware.drone.specs']],
        ]),
        tab('map', 'Project map', 'home', 'map', [
          ['Heading', ['map.headline', 'map.subhead']],
          ['Filter buttons and colour key', each('map.', ['filter_all', 'label_mining', 'label_defense', 'label_env'])],
          ['Map button and pin details', each('map.', ['recenter', 'position_label', 'precision_regional', 'precision_local', 'precision_exact', 'read_study'])],
          ['Under the map', ['map.disclaimer', 'map.reference_photo']],
        ]),
        tab('cases', 'Case studies', 'home', 'cases', [
          ['Heading', ['cases.section.heading', 'cases.section.subhead']],
          ['Case study tiles', ['cases.section.read']],
          ['View all tile', ['cases.section.all_photo', 'cases.section.all']],
        ]),
        tab('cta', 'Bottom banner', 'home', 'contact', [
          ['Bottom banner', ['wizard.header_title', 'home.hero.cta_text', 'home.hero.cta_contact']],
        ]),
      ],
    },
    {
      id: 'about', label: 'About page',
      tabs: [
        tab('story', 'Story & focus', 'about', 'about', [
          ['Opening photo and page title', ['about.feature_photo', 'about.title']],
          ['Line under the title', ['about.subtitle']],
          ['Text block 1', ['about.story_heading', 'about.story']],
          ['Text block 2', ['about.mission_heading', 'about.mission', 'about.mission_points']],
          ['Photo block', ['about.sensor_photo', 'about.sensor_caption']],
        ]),
        tab('team', 'Team', 'about', 'about-team', [['Heading', ['about.team_heading', 'about.team_subtitle']], ['People', teamKeys]]),
      ],
    },
    {
      id: 'methods', label: 'Methods page',
      tabs: [
        tab('header', 'Page heading', 'methods', 'top', [['Banner photo and page title', ['methods.uav_mag.photo', 'methods.common.title']]]),
        tab('flagship', 'Main section', 'methods', 'method-detail', [
          ['Heading and text', ['methods.mag.page_title', 'methods.mag.page_overview', 'methods.mag.specs']],
        ]),
        tab('supporting', 'Lower section', 'methods', 'method-supporting', [
          ['Small label', ['methods.common.cards_badge']],
          ...range(3).map((n) => [`Card ${n}`, [`methods.mag.card${n}_title`, `methods.mag.card${n}_desc`]]),
          ['Card 4', ['methods.lidar.page_title', 'methods.lidar.page_overview']],
          ['Card 5', ['methods.radiometrics.page_title', 'methods.radiometrics.page_overview']],
        ]),
        tab('cta', 'Bottom banner', 'methods', 'method-cta', [['Button', ['methods.common.cta']]]),
      ],
    },
    {
      id: 'industries', label: 'Industry pages',
      tabs: [
        industry('mining', 'Mining'), industry('defense', 'Defence'), industry('env', 'Environmental'),
        tab('common', 'Shared', 'client-mining', 'related-cases', [['Heading above the related case study', ['cases.page.related', 'cases.page.related_text']]]),
      ],
    },
    {
      id: 'cases', label: 'Case study pages',
      tabs: [
        tab('list', 'List of case studies', 'case-studies', 'case-studies', [
          ['Page heading', ['cases.section.badge', 'cases.page.title', 'cases.page.intro']],
          ['Filter buttons', each('cases.', ['filter_all', 'filter_mining', 'filter_defense', 'filter_env'])],
          ['Messages', each('cases.', ['notice_loading', 'notice_error', 'notice_missing', 'notice_empty'])],
          ['Feature under the list', each('cases.media.', ['headline', 'summary', 'link_label', 'link_url'])],
        ]),
        tab('single', 'Single case study', 'case-studies', 'case-study', [
          ['Top of the page', ['cases.article.back', 'cases.article.image_credit']],
          ['Fact labels', each('cases.article.fact_', ['organization', 'sector', 'method', 'tags', 'location', 'date', 'altitude', 'sensor', 'attribution'])],
          ['Section headings', ['industries.common.challenge_heading', 'industries.common.solution_heading', 'industries.common.results_heading', 'industries.common.value_heading', 'cases.article.limits']],
          ['Photo and heatmap slider', each('cases.article.', ['slider_photo', 'slider_heatmap', 'map_caption'])],
        ], { firstCase: true }),
      ],
    },
    {
      id: 'contact', label: 'Contact page',
      tabs: [
        tab('header', 'Page heading', 'contact', 'contact-page', [
          ['Page heading and banner picture', ['wizard.banner_photo', 'wizard.page_label', 'wizard.page_title', 'wizard.subtitle']],
        ]),
        tab('form', 'Steps & buttons', 'contact', 'contact-page', [
          ['Step names', range(4).map((n) => `wizard.step${n}_label`)],
          ['Step counter', ['wizard.step_counter', 'wizard.optional']],
          ['Buttons', each('wizard.', ['back', 'continue', 'send', 'submitting', 'uploading'])],
          ['Restored answers', ['wizard.restored', 'wizard.start_over']],
          ['Problem messages', each('wizard.error_', ['name', 'email', 'email_invalid', 'organization', 'industry', 'domain', 'objective', 'location', 'timeline', 'incomplete'])],
        ]),
        tab('step1', 'Step 1', 'contact', 'form-step-1', [
          ['Heading', ['wizard.step1_title', 'wizard.step1_blurb']],
          ['Name and email', each('wizard.', ['name_label', 'name_placeholder', 'email_label', 'email_placeholder'])],
          ['Phone and job title', each('wizard.', ['phone_label', 'job_label', 'job_placeholder'])],
          ['Organisation and website', each('wizard.', ['organization_label', 'organization_placeholder', 'website_label', 'website_placeholder'])],
        ]),
        tab('step2', 'Step 2', 'contact', 'form-step-2', [
          ['Heading', ['wizard.step2_title', 'wizard.step2_blurb']],
          ['Industry list', each('wizard.', ['industry_label', 'industry_placeholder', 'industry_1', 'industry_2', 'industry_3', 'industry_4'])],
          ['Project details', each('wizard.', ['project_name_label', 'location_label', 'location_hint', 'objective_label', 'description_hint'])],
        ]),
        tab('step3', 'Step 3', 'contact', 'form-step-3', [
          ['Heading', ['wizard.step3_title', 'wizard.step3_blurb']],
          ['Services list', ['wizard.services_label', ...range(6).map((n) => `wizard.service_${n}`)]],
          ['Timeline', each('wizard.', ['timeline_label', 'timeline_placeholder', 'timeline_1', 'timeline_2', 'timeline_3', 'date_label'])],
          ['Budget', ['wizard.budget_label', 'wizard.budget_placeholder', ...range(6).map((n) => `wizard.budget_${n}`)]],
          ['Existing datasets', each('wizard.', ['datasets_label'])],
        ]),
        tab('step4', 'Step 4', 'contact', 'form-step-4', [
          ['Heading', ['wizard.step4_title', 'wizard.step4_blurb']],
          ['File upload', each('wizard.', ['file_label', 'file_help', 'file_drag', 'file_browse', 'file_dropping', 'file_rules'])],
          ['Notes', each('wizard.', ['message_label'])],
          ['Contact method', each('wizard.', ['contact_method_label', 'contact_none', 'contact_1', 'contact_2', 'contact_3'])],
          ['Marketing choice', each('wizard.', ['consent_text', 'consent_note'])],
        ]),
        tab('sent', 'After sending', 'contact', 'contact-page', [
          ['Confirmation', each('wizard.', ['success_title', 'success_thanks', 'success_message', 'success_file'])],
          ['Reference number', ['wizard.reference_label', 'wizard.reference_note', 'wizard.another']],
        ]),
      ],
    },
    {
      id: 'procedures', label: 'Procedures page',
      tabs: [
        tab('page', 'Opening', 'procedures', 'procedures', [
          ['Opening photo, title and introduction', ['procedures.photo', 'procedures.title', 'procedures.intro']],
          ['Text block', ['procedures.framework_heading', 'procedures.framework_text']],
        ]),
        tab('timeline', 'Timeline', 'procedures', 'procedures-timeline', [
          ['Timeline headings', ['procedures.timeline_title', 'procedures.timeline_desc', 'procedures.step_word', 'procedures.team_heading', 'procedures.client_heading', 'procedures.outputs_heading']],
          ...range(5).map((n) => [`Row ${n}`, each(`procedures.step${n}_`, ['title', 'duration', 'status', 'summary', 'team', 'client', 'outputs'])]),
        ]),
        tab('cards', 'Cards', 'procedures', 'procedures-timeline', [
          ['Heading for the cards', ['procedures.methods_heading', 'procedures.methods_subtitle']],
          ...range(3).map((n) => [`Card ${n}`, [`procedures.method${n}_title`, `procedures.method${n}_desc`]]),
          ['Card button', ['procedures.method_link']],
        ]),
        tab('cta', 'Bottom button', 'procedures', 'procedures-timeline', [['Bottom button', ['procedures.cta']]]),
      ],
    },
    {
      id: 'footer', label: 'Footer',
      tabs: [tab('main', 'Footer', 'home', 'footer', [
        ['Logo and footer text', ['+header.brand_logo_light', '+footer.brand', '+footer.details']],
        ['Badges', ['footer.cert_badge', 'footer.partner_badge']],
        ['Links', each('footer.', ['link_cases', 'link_mining', 'link_defense', 'link_env', 'link_admin', 'link_contact'])],
        ['Copyright', ['+footer.copyright']],
      ])],
    },
  ];
}
