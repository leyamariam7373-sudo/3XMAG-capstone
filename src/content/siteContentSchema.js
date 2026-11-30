/**
 * siteContentSchema.js: the single registry of everything an admin can edit on the website.
 *
 * Each field is declared ONCE, here. From this list come:
 *   - INITIAL_SITE_CONTENT (the defaults),
 *   - the Section Editor, Media Gallery and Global & SEO screens,
 *   - what the public pages read (src/content/useContent.js).
 *
 * To add something editable: add a field below, then read it on a page with c.text(key) / c.image(key).
 * src/content/content.render.test.mjs fails if a field is registered but not shown on the website.
 *
 * A field whose default is '' is an OPTIONAL slot: the website shows nothing there until the admin fills it in.
 * Pure data: no React, no network.
 */

// ── field helpers ───────────────────────────────────────────────────────────
// card: which editor card the field sits in ('media' | 'copy' | 'meta')

const text = (key, label, def, opts = {}) => ({ key, label, type: 'text', def, card: 'copy', ...opts });
const long = (key, label, def, opts = {}) => ({ key, label, type: 'richtext', def, card: 'copy', ...opts });
const list = (key, label, items, opts = {}) => ({
  key, label, type: 'richtext', def: items.join('\n'), card: 'copy', list: true, help: 'One item per line.', ...opts,
});
const meta = (key, label, def, opts = {}) => text(key, label, def, { card: 'meta', ...opts });
const image = (key, label, def, alt, gallery, hint, opts = {}) => ({
  key, label, type: 'image', def, alt, gallery, hint, card: 'media', ...opts,
});

const SIZE = {
  hero: 'Recommended 1920 × 1080 (landscape)',
  wide: 'Recommended 1600 × 900',
  tile: 'Recommended 1200 × 800',
  portrait: 'Recommended 800 × 800 (face centred)',
  logo: 'Transparent PNG or SVG, about 320 × 80',
  badge: 'Transparent PNG or SVG, about 200 × 200',
};

// ── repeating blocks ────────────────────────────────────────────────────────

const blocks = (prefix, items) => items.flatMap(([title, desc], i) => [
  text(`${prefix}${i + 1}_title`, `Card ${i + 1}: title`, title),
  long(`${prefix}${i + 1}_desc`, `Card ${i + 1}: description`, desc),
]);

// ── survey methods ──────────────────────────────────────────────────────────

// The flagship method, then five supporting capabilities (the first three share one set of cards).
const SUPPORTING = [
  ['Survey planning and field deployment', 'Method selection, operational planning and acquisition organised around the project objective.'],
  ['Geophysical processing and GIS', 'Data review, processing, mapping and integration with available reference information.'],
  ['Technical interpretation', 'Assessment of geophysical responses in context, with limitations and follow-up recommendations.'],
];

const methodPageFields = [
  image('methods.uav_mag.photo', 'UAV magnetometry photo', '/method-mag.png', 'UAV flying a magnetic survey', 'methods', SIZE.wide),
  meta('methods.mag.tag', 'Flagship: small tag on the photo', 'Flagship capability'),
  text('methods.mag.page_title', 'Flagship: headline', 'UAV Magnetometry'),
  long('methods.mag.page_overview', 'Flagship: description', 'UAV magnetometry measures variations in the Earth’s magnetic field using a sensor carried by an unmanned aircraft. Flying controlled survey lines at project-specific spacing and altitude allows 3XMAG to collect dense magnetic observations over areas that may be slow, hazardous or disruptive to traverse on foot. The measurements are corrected, processed and interpreted to map magnetic patterns and prioritize anomalies for further investigation.'),
  meta('methods.mag.specs', 'Flagship: sensor specs line', '', { suggestion: 'Only verified specifications' }),
  ...blocks('methods.mag.card', SUPPORTING),
  text('methods.lidar.page_title', 'Capability 4: title', 'Complementary Methods'),
  long('methods.lidar.page_overview', 'Capability 4: description', 'Project scoping may include ground magnetometry, gravity surveying or audio-magnetotellurics (AMT), with delivery responsibilities and specialist support defined in the proposal.'),
  text('methods.radiometrics.page_title', 'Capability 5: title', 'Research and Development'),
  long('methods.radiometrics.page_overview', 'Capability 5: description', 'Sensor integration and more automated processing are ongoing development priorities. AI-assisted interpretation and improved field feedback are development directions, not a released autonomous analytics product.'),
];

// ── industries ──────────────────────────────────────────────────────────────

const SECTORS = [
  {
    id: 'mining', label: 'Mining', nav: 'Mining & Energy',
    photo: '/sector-mining.png', accent: '/industry-mining-aerial.png', alt: 'Exploration terrain viewed from the air', photoLabel: 'Mining & Energy tile photo',
    hook: 'Map geological structures and magnetic anomalies to focus exploration and guide follow-up.', title: 'Geophysical insight for focused exploration.',
    overview: '3XMAG supports mining and energy projects with regional and focused magnetic surveys, processing and interpretation. We help teams investigate geological structures and prioritise areas for complementary surveys and follow-up work.',
    detail: [
      'Map magnetic contrasts associated with contacts, faults and intrusive bodies. Support mineral characterisation studies by relating geophysical responses to geological evidence. Investigate structural controls relevant to mineral and geothermal exploration.',
      'The agreed scope may include magnetic maps, interpreted anomaly zones, GIS-compatible datasets and technical reporting. Magnetic interpretation does not replace sampling, drilling or resource evaluation.',
    ],
    cta: 'Discuss a project',
  },
  {
    id: 'defense', label: 'Defence', nav: 'Defence',
    photo: '/sector-defense.png', accent: '/industry-defense-wetlands.png', alt: 'Wetland terrain viewed from the air', photoLabel: 'Defence tile photo',
    hook: 'Evaluate UAV magnetic surveying for UXO-related anomaly assessment and specialised validation work.', title: 'Subsurface anomaly mapping for defence validation.',
    overview: '3XMAG applies UAV-enabled magnetometry to the investigation of potential buried ferrous targets. Our defence work centres on field pilots, technical assessment and collaboration to evaluate performance in challenging environments.',
    detail: [
      'Magnetic surveying can help locate anomalies consistent with buried ferrous objects, including potential UXO-related sources. Interpretation considers site history, geology and other possible causes. An anomaly alone does not confirm an explosive item or establish that a site is safe.',
      'We are seeking partners for controlled trials, reference datasets and field-validation opportunities.',
    ],
    cta: 'Discuss a project',
  },
  {
    id: 'env', label: 'Environmental', nav: 'Environmental Monitoring',
    photo: '/sector-env.png', accent: '/industry-env-forest.png', alt: 'Natural terrain viewed from the air', photoLabel: 'Environmental Monitoring tile photo',
    hook: 'Use geophysical interpretation to support hydrological assessment and sensitive-site planning.', title: 'Geophysical evidence for environmental decisions.',
    overview: '3XMAG supports hydrological investigations and sensitive-site assessment through UAV geophysics and spatial interpretation. We help teams investigate subsurface conditions and identify where further field verification is needed.',
    detail: [
      'Where suitable contrasts exist, geophysical interpretation can contribute to assessments of bedrock, sediment distribution and structural variation. Combined with site information and field verification, it can support hydrological planning and follow-up investigation.',
      'UAV acquisition can reduce the need to traverse sensitive terrain. It does not eliminate environmental or operational constraints.',
    ],
    cta: 'Discuss a project',
  },
  {
    id: 'collab', label: 'Cross-sector enquiry', nav: 'Cross-sector or research enquiry',
    photo: '/sector-collab.png', accent: '/industry-collab-lab.png', alt: 'Applied research work', photoLabel: 'Inquiry tile and cross-sector page photo',
    hook: '', title: 'Cross-sector or research enquiry',
    overview: 'We are seeking partners for controlled trials, reference datasets and field-validation opportunities.',
    detail: [
      'Collaboration to evaluate performance in challenging environments. Opportunities to compare interpretation with reference information.',
      'Findings require ground-truthing or complementary investigation.',
    ],
    cta: 'Discuss a project',
  },
];

const sectorFields = (s) => [
  image(`industries.${s.id}.photo`, s.photoLabel, s.photo, s.alt, 'industries', SIZE.hero),
  image(`industries.${s.id}.accent_photo`, `${s.label} page: side photo`, s.accent, `${s.title} operations`, 'industries', SIZE.tile),
  meta(`industries.${s.id}.nav_label`, 'Menu label (navigation dropdown)', s.nav),
  text(`industries.${s.id}.title`, 'Page headline', s.title),
  long(`industries.${s.id}.overview`, 'Page introduction (first paragraph under the photo)', s.overview),
  // the home page has a tile for each industry; cross-sector has none, so no tile line
  ...(s.id === 'collab' ? [] : [meta(`industries.${s.id}.highlight`, 'Home tile line', s.hook, { suggestion: 'Optional' })]),
  meta(`industries.${s.id}.cta`, 'Button', s.cta),
  ...s.detail.map((paragraph, i) => long(`industries.${s.id}.detail_${i + 1}`, `Page paragraph ${i + 1}`, paragraph)),
];

// ── about: team, values, partners ───────────────────────────────────────────

const TEAM = [
  ['Pablo Arzate', 'Founder', 'Pablo is a product developer with more than a decade of experience in industrial design, prototyping and advanced manufacturing. At 3XMAG, his work connects applied R&D, UAV sensing and the development of tools for geophysical investigation.', '/hero-bg.png', 'Founder headshot'],
  ['', '', '', '', 'Team member 2 headshot'],
  ['', '', '', '', 'Team member 3 headshot'],
];

const teamFields = TEAM.flatMap(([name, role, bio, photo, photoLabel], i) => [
  image(`about.team${i + 1}_photo`, `${photoLabel}${name ? `: ${name}` : ''}`, photo, name || 'Team member', 'team', SIZE.portrait),
  text(`about.team${i + 1}_name`, `Person ${i + 1}: name`, name),
  meta(`about.team${i + 1}_role`, `Person ${i + 1}: role`, role),
  long(`about.team${i + 1}_bio`, `Person ${i + 1}: biography`, bio),
]);

const VALUES = [
  ['Decision-focused design', 'We design geophysical investigations around the decision you need to make.'],
  ['Documented procedures', 'Deploy calibrated UAV and geophysical systems using documented flight, safety and quality-control procedures.'],
  ['Stated limits', 'Magnetic anomalies are interpreted in context and require ground-truthing or complementary investigation.'],
  ['Applied research', 'Sensor integration and more automated processing are ongoing development priorities.'],
];

const PARTNERS = [
  ['Carleton News', 'Mer Bleue pilot', '3XMAG’s Mer Bleue pilot featured by Carleton News.'],
  ['', '', ''],
  ['', '', ''],
];

// ── 3D viewer chapters ──────────────────────────────────────────────────────

// In the title, a new line breaks the headline and *asterisks* make the words italic.
const CHAPTERS = [
  ['overview', 'Overview', 'THE COMPLETE PICTURE', 'Read what lies\n*beneath.*', 'Follow a magnetic survey from the terrain above to the geological possibilities below.', 'Explore the relationship between land, measurements and interpretation. Every stage reveals a different part of the same synthetic scene.', 'Explore the terrain'],
  ['terrain', 'Terrain', 'UNDERSTAND THE SITE', 'Start with\n*the land.*', 'Topography sets the context for flight planning. Surface outcrops and terrain relief help frame the subsurface questions.', 'This is a fictional terrain with real photogrammetry rock assets. The surface gives context; it does not establish what lies beneath.', 'Follow the survey'],
  ['acquisition', 'Acquire', 'COLLECT THE MEASUREMENTS', 'Fly the grid.\n*Measure the field.*', 'A suspended magnetometer follows planned survey lines. Repeated passes turn individual observations into spatial coverage.', 'The flight replay follows the synthetic terrain-clearance profile. The aircraft and payload are schematic representations.', 'Reveal the response'],
  ['response', 'Response', 'SEE THE MAGNETIC RESPONSE', 'A pattern\n*in the field.*', 'Magnetic contrasts produce spatial anomalies. Here, a forward calculation links the assumed subsurface bodies to a total-field response.', 'The response is calculated at 15 m above terrain and draped near the surface for display. Colour shows a magnetic anomaly, not ore grade.', 'Look below the surface'],
  ['targets', 'Targets', 'EXAMINE A SOURCE HYPOTHESIS', 'Below the\n*surface.*', 'Two assumed susceptibility contrasts generate this example. Explore their geometry and the geological context around them.', 'Magnetic data constrain possible source models. These textured envelopes are illustrative; they are not confirmed mineral bodies.', 'Connect the evidence'],
  ['interpretation', 'Interpret', 'CONNECT THE EVIDENCE', 'From a signal\n*to a better question.*', 'Survey geometry, anomaly patterns and geological context work together to guide the next investigation.', 'A field interpretation needs validation: local geology, complementary geophysics and, where appropriate, direct investigation. An anomaly alone does not identify a mineral.', 'Restart the journey'],
];

export const CHAPTER_IDS = CHAPTERS.map((c) => c[0]);

const chapterFields = ([id, name, eyebrow, title, description, insight, next]) => [
  meta(`hardware.chapter.${id}_name`, `${name}: step button`, name),
  meta(`hardware.chapter.${id}_eyebrow`, `${name}: small label`, eyebrow),
  long(`hardware.chapter.${id}_title`, `${name}: headline`, title, { help: 'New line = line break. *Asterisks* = italic.' }),
  long(`hardware.chapter.${id}_description`, `${name}: description`, description),
  long(`hardware.chapter.${id}_insight`, `${name}: insight note`, insight),
  meta(`hardware.chapter.${id}_next`, `${name}: next button`, next),
];

// ── procedures timeline ─────────────────────────────────────────────────────

const TIMELINE = [
  ['Survey design and feasibility', 'Step 1', 'Design', 'Define the objective, area of interest, operating constraints, sensor configuration and resolution.', 'Method selection and operational planning organised around the project objective.', 'The objective, general location and desired timeline.', ['Agreed survey scope']],
  ['Field acquisition', 'Step 2', 'Field', 'Deploy calibrated UAV and geophysical systems using documented flight, safety and quality-control procedures.', 'Acquisition with documented flight, safety and quality-control procedures.', 'Site information and access arrangements.', ['Field measurements']],
  ['Processing and interpretation', 'Step 3', 'Analysis', 'Correct, filter and integrate field measurements to distinguish regional trends from localized anomalies.', 'Correction, filtering, integration and technical interpretation.', 'Available reference information.', ['Mapped magnetic products']],
  ['Decision-ready delivery', 'Step 4', 'Delivery', 'Provide mapped outputs, technical interpretation and GIS-compatible files for the client’s next engineering, exploration or validation step.', 'Mapped outputs, technical interpretation and GIS-compatible files.', 'The next engineering, exploration or validation step.', ['Mapped outputs', 'Technical interpretation', 'GIS-compatible files']],
  ['Follow-up and validation', 'Next', 'Validation', 'Findings identify where further investigation is warranted.', 'Limitations and follow-up recommendations.', 'Ground-truthing or complementary investigation.', ['Follow-up recommendations']],
];

export const TIMELINE_COUNT = TIMELINE.length;

const timelineFields = TIMELINE.flatMap(([title, duration, status, summary, team, client, outputs], i) => {
  const p = `procedures.step${i + 1}`;
  return [
    text(`${p}_title`, `Milestone ${i + 1}: title`, title),
    meta(`${p}_duration`, `Milestone ${i + 1}: duration`, duration),
    meta(`${p}_status`, `Milestone ${i + 1}: owner badge`, status),
    long(`${p}_summary`, `Milestone ${i + 1}: summary`, summary),
    long(`${p}_team`, `Milestone ${i + 1}: what 3XMAG does`, team),
    long(`${p}_client`, `Milestone ${i + 1}: what the client provides`, client),
    list(`${p}_outputs`, `Milestone ${i + 1}: deliverables`, outputs),
  ];
});

// ── inquiry form headings ───────────────────────────────────────────────────

export const WIZARD_STEPS = [
  ['Contact Details', 'How should our team reach you?'],
  ['Your Organization', 'Tell us about your organization and the industry you work in.'],
  ['Project Scope', 'Tell us about your project. Please do not include sensitive coordinates or confidential files.'],
  ['Project Requirements', 'Not sure which services you need? Leave this blank and we will review the options with you.'],
  ['Additional Information', 'Add a message or anything else we should know before we reply.'],
];

// ── search engine listings ──────────────────────────────────────────────────

export const SEO_PAGES = [
  ['home', 'Home', '3XMAG | UAV Geophysics & Aerial Magnetometry', '3XMAG Technologies Inc. is an Ottawa-based geophysics and subsurface-intelligence company. We combine UAV-enabled surveying, geophysical processing and technical interpretation to support mining and energy, defence, and environmental decisions.'],
  ['about', 'About', 'About Us | 3XMAG Technologies Inc.', '3XMAG Technologies Inc. is an Ottawa-based geophysics and subsurface-intelligence company. We combine UAV-enabled surveying, geophysical processing and technical interpretation to support mining and energy, defence, and environmental decisions.'],
  ['procedures', 'Procedures', 'Survey Procedures | 3XMAG', 'Survey design, field acquisition, processing, interpretation and decision-ready delivery from 3XMAG.'],
  ['methods', 'Methods', 'UAV Magnetometry & Geophysical Methods | 3XMAG', 'UAV magnetometry, survey planning, geophysical processing, GIS and technical interpretation from 3XMAG.'],
  ['method-uav-mag', 'UAV Magnetometry', 'UAV Magnetometry | 3XMAG', 'Controlled UAV survey lines, processing and interpretation to map magnetic patterns and prioritize anomalies.'],
  ['method-lidar', 'Complementary Methods', 'Complementary Geophysical Methods | 3XMAG', 'Ground magnetometry, gravity surveying or audio-magnetotellurics, defined in project scoping.'],
  ['method-radiometrics', 'Research & Development', 'Research and Development | 3XMAG', 'Sensor integration and more automated processing are ongoing development priorities.'],
  ['client-mining', 'Mining & Energy', 'Mining & Energy Geophysics | 3XMAG', 'Regional and focused magnetic surveys, processing and interpretation for mining and energy projects.'],
  ['client-defense', 'Defence', 'Defence Geophysics & Field Validation | 3XMAG', 'UAV-enabled magnetometry for the investigation of potential buried ferrous targets, with field pilots and validation.'],
  ['client-env', 'Environmental Monitoring', 'Environmental Geophysics | 3XMAG', 'UAV geophysics and spatial interpretation for hydrological investigations and sensitive-site assessment.'],
  ['client-collab', 'Cross-sector', 'Cross-sector & Research Enquiries | 3XMAG', 'Controlled trials, reference datasets and field-validation opportunities.'],
  ['case-studies', 'Case Studies', 'Geophysical Case Studies & Field Pilots | 3XMAG', 'Selected project summaries and technical context from 3XMAG.'],
  ['contact', 'Contact', 'Discuss a Project | 3XMAG', 'Share your objective, general location and intended timeline. 3XMAG will assess method fit with you.'],
];

// ── the editor layout (section -> tabs -> fields) ───────────────────────────
// route + anchor = where the live preview goes when the section or tab is opened.

const tab = (id, label, route, anchor, fields) => ({ id, label, route, anchor, fields });

const LOREM_SHORT = 'Method selection, operational planning and acquisition organised around the project objective.';
const LOREM_LONG = 'We design geophysical investigations around the decision you need to make, from survey design and field acquisition to processing, interpretation and decision-ready delivery.';

export const EDITOR_SECTIONS = [
  {
    id: 'header', label: 'Header & Branding', description: 'Logos and navigation menu',
    tabs: [tab('main', 'Header', 'home', 'top', [
      image('header.brand_logo_light', 'Light navbar logo', '', '3XMAG Technologies logo', 'brand', SIZE.logo, { note: 'Replaces the text wordmark in the top bar.' }),
      image('header.brand_logo_dark', 'Dark / contrast logo', '', '3XMAG Technologies logo', 'brand', SIZE.logo, { note: 'Shown at the top of the mobile menu.' }),
      meta('header.nav_home', 'Menu: Home', 'Home'),
      meta('header.nav_about', 'Menu: About', 'ABOUT'),
      meta('header.nav_methods', 'Menu: Methods', 'METHODS'),
      meta('header.nav_industries', 'Menu: Industries', 'INDUSTRIES'),
      meta('header.nav_all_methods', 'Mobile menu: all methods', 'All Survey Methods'),
      meta('header.cta_consultation', 'Contact button', 'DISCUSS A PROJECT'),
      meta('header.cta_mobile', 'Mobile menu button', 'Discuss a project →'),
    ])],
  },
  {
    id: 'hero', label: 'Home / Hero', description: 'Landing headline, badges, buttons and backdrop',
    tabs: [
      tab('main', 'Hero', 'home', 'hero', [
        image('home.hero.bg_image', 'Hero cinematic backdrop photo', '/hero-bg.png', '3XMAG survey drone flying over terrain', 'hero', SIZE.hero),
        long('home.hero.title', 'Main headline', 'Geophysical intelligence for informed subsurface decisions.', { max: 80, help: 'Each new line starts a new headline line.' }),
        meta('home.hero.cta_project', 'Home tile that opens the inquiry form: label', 'Discuss a project'),
        meta('home.hero.badge_autonomy', 'Badge: capability', 'AUTONOMOUS UAV GEOPHYSICS'),
        meta('home.hero.badge_est', 'Badge: founded', 'EST. 2018'),
        meta('home.hero.location', 'Badge: location', 'OTTAWA, CANADA'),
      ]),
      tab('banner', 'Call-to-action banner', 'home', 'contact', [
        text('wizard.header_title', 'Banner headline (all pages)', 'What do you need to understand about your site?', { max: 90 }),
        long('home.hero.cta_text', 'Banner explanation (home page)', 'Tell us the objective, general location and intended timeline. We will assess method fit and the information needed to scope the work.'),
        meta('home.hero.cta_contact', 'Banner button', 'Discuss a project'),
        meta('methods.common.cta', 'Banner button on the Methods page', 'Discuss a project'),
        meta('procedures.cta', 'Button on the Procedures page', 'Discuss a project'),
      ]),
    ],
  },
  {
    id: 'about', label: 'About Us', description: 'Story, mission, team, values and partners',
    tabs: [
      tab('story', 'Story & Mission', 'about', 'about', [
        image('about.feature_photo', 'Origin story field survey photo', '/about-drone-field.png', '3XMAG UAV survey drone flying over Canadian Shield terrain', 'other', SIZE.hero),
        image('about.sensor_photo', 'Sensor array detail photo', '/about-sensor-detail.png', 'Triaxial magnetometer sensor on UAV boom', 'other', SIZE.tile),
        image('about.banner_photo', 'Wide banner photo', '/about-drone-field.png', 'Aerial survey operations', 'other', SIZE.hero),
        meta('about.label', 'Page label', 'About 3XMAG'),
        text('about.title', 'Page title', 'Pioneering High-Resolution Aerial Diagnostics', { max: 70 }),
        long('about.subtitle', 'Page subtitle', '3XMAG Technologies Inc. is an Ottawa-based geophysics and subsurface-intelligence company. We combine UAV-enabled surveying, geophysical processing and technical interpretation to support mining and energy, defence, and environmental decisions.'),
        text('about.story_heading', 'Story heading', 'Built on Field Experience'),
        long('about.story', 'Company story', '3XMAG grew from a background in geophysical exploration and the practical challenge of collecting useful data in demanding environments. That experience continues through survey delivery, sensor integration and collaborative field validation.'),
        text('about.mission_heading', 'Focus heading', 'Our Focus'),
        long('about.mission', 'Focus statement', '3XMAG Technologies Inc. is an Ottawa-based geophysics company combining field-survey experience with product development and applied research. Our focus is practical subsurface information for mining and energy, defence and environmental applications.'),
        list('about.mission_points', 'Focus points', ['Mining and energy', 'Defence', 'Environmental applications']),
        meta('about.sensor_caption', 'Sensor photo caption', 'Triaxial magnetometer'),
        long('about.banner_text', 'Wide banner text', 'Geophysics and\nsubsurface intelligence'),
      ]),
      tab('team', 'Team', 'about', 'about-team', [
        meta('about.team_badge', 'Section label', 'Leadership'),
        text('about.team_heading', 'Section heading', 'Founder'),
        long('about.team_subtitle', 'Section subtitle', 'Applied R&D, UAV sensing and tools for geophysical investigation.'),
        ...teamFields,
      ]),
      tab('values', 'Core Values', 'about', 'about-values', [
        meta('about.values_badge', 'Section label', 'Core Principles'),
        text('about.values_heading', 'Section heading', 'How We Work'),
        ...VALUES.flatMap(([t, d], i) => [
          text(`about.val${i + 1}_title`, `Value ${i + 1}: title`, t),
          long(`about.val${i + 1}_desc`, `Value ${i + 1}: description`, d),
        ]),
      ]),
      tab('partners', 'Partnerships', 'about', 'about-partners', [
        meta('about.partners_badge', 'Section label', 'Resources'),
        text('about.partners_heading', 'Section heading', 'Media Reference'),
        long('about.partners_subtitle', 'Section subtitle', 'Read about the field investigation and the development of UAV-enabled geophysics.'),
        ...PARTNERS.flatMap(([org, project, summary], i) => [
          text(`about.partner${i + 1}_org`, `Partner ${i + 1}: organisation`, org),
          meta(`about.partner${i + 1}_project`, `Partner ${i + 1}: project`, project),
          long(`about.partner${i + 1}_summary`, `Partner ${i + 1}: summary`, summary),
          meta(`about.partner${i + 1}_url`, `Partner ${i + 1}: link (https://)`, i === 0 ? 'https://carleton.ca/news/story/3xmag-drones-mer-bleue-bog/' : ''),
        ]),
      ]),
    ],
  },
  {
    id: 'methods', label: 'Survey Methods', description: 'The home page steps and the Methods page',
    tabs: [
      tab('overview', 'Home section', 'home', 'methods', [
        meta('methods.overview.badge', 'Home: label above the four service steps', 'How we work'),
        long('methods.overview.heading', 'Home: problem statement headline', 'Know more before committing resources.'),
        long('methods.overview.desc', 'Home: problem statement', 'Incomplete subsurface information makes exploration and site planning harder. Terrain, access and survey constraints can leave important gaps. We design geophysical investigations around the decision you need to make, helping identify where further investigation is warranted.'),
        ...[
          ['Survey design and feasibility', 'Define the objective, area of interest, operating constraints, sensor configuration and resolution.'],
          ['Field acquisition', 'Deploy calibrated UAV and geophysical systems using documented flight, safety and quality-control procedures.'],
          ['Processing and interpretation', 'Correct, filter and integrate field measurements to distinguish regional trends from localized anomalies.'],
          ['Decision-ready delivery', 'Provide mapped outputs, technical interpretation and GIS-compatible files for the client’s next engineering, exploration or validation step.'],
        ].flatMap(([t, d], i) => [
          text(`methods.step${i + 1}_title`, `Home: step ${i + 1} title`, t),
          long(`methods.step${i + 1}_desc`, `Home: step ${i + 1} description`, d),
        ]),
      ]),
      tab('page', 'Methods page', 'methods', 'method-detail', [
        meta('methods.common.label', 'Methods page: label', 'Survey methods'),
        text('methods.common.title', 'Methods page: title', 'Methods & Capabilities'),
        meta('methods.common.cards_badge', 'Cards label', 'Supporting capabilities'),
        ...methodPageFields,
      ]),
    ],
  },
  {
    id: 'industries', label: 'Industries', description: 'The four sector tiles and pages',
    tabs: [
      ...SECTORS.map((s) => tab(s.id, s.label, `client-${s.id}`, 'client-page', sectorFields(s))),
      tab('common', 'Shared headings', 'client-mining', 'client-page', [
        meta('industries.common.challenge_heading', 'Question card heading', 'Question'),
        meta('industries.common.solution_heading', 'Approach card heading', 'Approach'),
        meta('industries.common.results_heading', 'Findings card heading', 'Findings'),
        meta('industries.common.value_heading', 'Value card heading', 'Value'),
      ]),
    ],
  },
  {
    id: 'hardware', label: 'Drone Hardware', description: 'Method illustration and 3D inspector',
    tabs: [
      tab('aircraft', 'Aircraft', 'home', 'drone', [
        image('hardware.drone.photo_main', 'Front-quarter aircraft photo', '', 'Survey aircraft, front quarter', 'drone', SIZE.tile),
        image('hardware.drone.photo_frame', 'Carbon-fibre hexacopter frame detail', '', 'Carbon-fibre hexacopter frame detail', 'drone', SIZE.tile),
        image('hardware.drone.photo_sensor', 'Triaxial fluxgate magnetometer boom payload', '', 'Triaxial fluxgate magnetometer boom payload', 'drone', SIZE.tile),
        image('hardware.drone.photo_avionics', 'Avionics & motor decoupling schematic', '', 'Avionics and motor decoupling schematic', 'drone', SIZE.tile),
        text('hardware.drone.model_name', 'Section heading', 'UAV Magnetometry'),
        long('hardware.drone.description', 'Section summary', 'An illustrated walk-through of a UAV magnetic survey on a synthetic site. It contains no measured survey data.'),
        meta('hardware.drone.wingspan', 'Spec: wingspan', '', { suggestion: 'Only verified specifications' }),
        meta('hardware.drone.endurance', 'Spec: endurance', '', { suggestion: 'Only verified specifications' }),
        meta('hardware.drone.payload_capacity', 'Spec: payload capacity', '', { suggestion: 'Only verified specifications' }),
        meta('hardware.drone.noise_compensation', 'Spec: noise compensation', '', { suggestion: 'Only verified specifications' }),
        meta('hardware.drone.flight_speed', 'Spec: flight speed', '', { suggestion: 'Only verified specifications' }),
      ]),
      tab('viewer', '3D inspector', 'home', 'drone', [
        image('hardware.viewer.fallback_hero', '3D viewer backup image: overview', '/models/fallback_hero.png', '3D survey scene overview', 'drone', SIZE.wide, { note: 'Only shown if a visitor’s browser cannot display 3D.' }),
        image('hardware.viewer.fallback_surface', '3D viewer backup image: terrain', '/models/fallback_surface.png', '3D survey terrain', 'drone', SIZE.wide, { note: 'Only shown if a visitor’s browser cannot display 3D.' }),
        image('hardware.viewer.fallback_payload', '3D viewer backup image: payload', '/models/fallback_payload.png', '3D survey payload', 'drone', SIZE.wide, { note: 'Only shown if a visitor’s browser cannot display 3D.' }),
        ...CHAPTERS.flatMap(chapterFields),
      ]),
    ],
  },
  {
    id: 'cases', label: 'Case Study Headings', description: 'Headings only. Write case studies under "Map & Case Studies" in the menu.',
    tabs: [
      tab('heading', 'Home and case study page', 'home', 'cases', [
        meta('cases.section.badge', 'Small label (case studies page)', 'Case Files'),
        text('cases.section.heading', 'Home page heading', 'Field Operations'),
        long('cases.section.subhead', 'Explanation under the home page heading', 'A closer look at our surveys: the question, the approach and what the data showed.'),
        meta('cases.section.all', '"View all" tile and button', 'View All Case Studies'),
        image('cases.section.all_photo', '"View all" tile: photo', '/about-sensor-detail.png', 'Magnetometer sensor detail', 'other', SIZE.tile),
        meta('cases.section.read', 'Tile link text', 'Read Case Study →'),
        meta('cases.section.tile_label', 'Home tile that opens case studies: label', 'Explore our work'),
        image('cases.section.tile_photo', 'Home tile that opens case studies: photo', '/about-drone-field.png', 'UAV survey aircraft over natural terrain', 'other', SIZE.tile),
      ]),
      tab('page', 'Case studies page', 'case-studies', 'case-studies', [
        text('cases.page.title', 'Page title', 'Geophysical Case Studies & Survey Deliverables'),
        long('cases.page.intro', 'Page introduction', 'Explore selected case studies and explanations of our survey approach, interpretation process and application limits.'),
        text('cases.page.related', 'Heading on industry pages', 'Related Case Studies'),
      ]),
    ],
  },
  {
    id: 'map', label: 'Operations Map', description: 'Map headings. Pins are edited in Map & Case Studies',
    tabs: [tab('main', 'Map section', 'home', 'map', [
      image('map.reference_photo', 'Operations footprint reference graphic', '', 'Survey operations footprint', 'other', SIZE.wide),
      text('map.headline', 'Heading', 'Project Map'),
      long('map.subhead', 'Subtitle', 'Selected projects shown at regional level. Click a pin to view details.'),
      long('map.disclaimer', 'Privacy disclaimer', 'Map positions are approximate and regional.'),
    ])],
  },
  {
    id: 'procedures', label: 'Procedures Page', description: 'The /procedures page and delivery timeline',
    tabs: [
      tab('page', 'Page copy', 'procedures', 'procedures', [
        meta('procedures.badge', 'Hero label', 'Standard Operations'),
        text('procedures.title', 'Hero title', 'Methods & Procedures'),
        long('procedures.intro', 'Hero paragraph', LOREM_LONG),
        text('procedures.framework_heading', 'Framework heading', 'From question to mapped result'),
        long('procedures.framework_p1', 'Framework paragraph 1', LOREM_LONG),
        long('procedures.framework_p2', 'Framework paragraph 2', LOREM_LONG),
        meta('procedures.methods_badge', 'Methods label', 'Methodology'),
        text('procedures.methods_heading', 'Methods heading', 'Methods and Capabilities'),
        long('procedures.methods_subtitle', 'Methods subtitle', LOREM_SHORT),
        text('procedures.method1_title', 'Method card 1: title', 'UAV Magnetometry'),
        long('procedures.method1_desc', 'Method card 1: description', LOREM_SHORT),
        text('procedures.method2_title', 'Method card 2: title', 'Complementary Methods'),
        long('procedures.method2_desc', 'Method card 2: description', LOREM_SHORT),
        text('procedures.method3_title', 'Method card 3: title', 'Research and Development'),
        long('procedures.method3_desc', 'Method card 3: description', LOREM_SHORT),
        meta('procedures.method_link', 'Method card button', 'View Specifications'),
      ]),
      tab('timeline', 'Timeline', 'procedures', 'procedures-timeline', [
        text('procedures.timeline_title', 'Timeline heading', 'Project Delivery Timeline'),
        long('procedures.timeline_desc', 'Timeline instructions', 'Click on individual milestones to see operational dependencies, client involvement, and deliverables.'),
        meta('procedures.team_heading', 'Column: 3XMAG', 'What 3XMAG Does'),
        meta('procedures.client_heading', 'Column: client', 'What is Required from You'),
        meta('procedures.outputs_heading', 'Deliverables heading', 'Deliverables & Outputs'),
        ...timelineFields,
      ]),
    ],
  },
  {
    id: 'wizard', label: 'Consultation Wizard', description: 'Contact page and inquiry form headings',
    tabs: [tab('main', 'Contact page', 'contact', 'contact-page', [
      image('wizard.banner_photo', 'Mission planning banner', '', 'Consultation mission planning', 'other', SIZE.wide),
      meta('wizard.page_label', 'Page label', 'Project enquiry'),
      text('wizard.page_title', 'Page title', 'Tell us what you need to understand.'),
      long('wizard.subtitle', 'Page introduction', 'Share the objective, general location and desired timeline. You do not need to select a sensor or survey method—we will review the options with you.\n\nFor an initial enquiry, do not include sensitive site coordinates, restricted information or confidential technical files.', { help: '{steps} is replaced with the number of steps. A blank line starts a new paragraph.' }),
      ...WIZARD_STEPS.flatMap(([title, blurb], i) => [
        text(`wizard.step${i + 1}_title`, `Step ${i + 1}: heading`, title),
        long(`wizard.step${i + 1}_blurb`, `Step ${i + 1}: instructions`, blurb),
      ]),
      text('wizard.success_title', 'After submitting: heading', 'Enquiry Received'),
      long('wizard.success_message', 'After submitting: next steps', 'Your enquiry has been received. Our team will review the details and contact you to discuss next steps.'),
    ])],
  },
  {
    id: 'footer', label: 'Footer & Compliance', description: 'Footer logos, badges and links',
    tabs: [tab('main', 'Footer', 'home', 'footer', [
      image('footer.secondary_logo', 'Secondary footer logo', '', '3XMAG secondary logo', 'brand', SIZE.logo, { note: 'Replaces the text wordmark in the footer.' }),
      image('footer.cert_badge', 'Certification badge', '', 'Certification badge', 'brand', SIZE.badge, { note: 'Upload only a badge 3XMAG is authorised to display.' }),
      image('footer.partner_badge', 'Partner badge', '', 'Partner badge', 'brand', SIZE.badge, { note: 'Upload only a badge 3XMAG is authorised to display.' }),
      meta('footer.link_cases', 'Link: Case Studies', 'Case Studies'),
      meta('footer.link_contact', 'Link: Contact', 'Contact'),
      meta('footer.link_mining', 'Link: Mining & Energy', 'Mining & Energy'),
      meta('footer.link_defense', 'Link: Defence', 'Defence'),
      meta('footer.link_env', 'Link: Environmental Monitoring', 'Environmental Monitoring'),
      meta('footer.link_admin', 'Link: Admin', 'Admin'),
    ])],
  },
];

/** The "Global & SEO" screen. */
export const GLOBAL_GROUPS = [
  {
    id: 'brand', label: 'Brand titles', fields: [
      text('header.brand_name', 'Top bar wordmark', '3XMAG TECHNOLOGIES', { help: 'Used when no navbar logo is uploaded.' }),
      text('footer.brand', 'Footer wordmark', '3XMAG Technologies', { help: 'Used when no footer logo is uploaded.' }),
    ],
  },
  {
    id: 'contact', label: 'Contact information & legal', fields: [
      text('footer.address', 'Tagline and location', 'Geophysics and subsurface intelligence. · Ottawa, Canada'),
      text('footer.email', 'Contact email', 'pablo@3xmag.ca'),
      text('footer.phone', 'Phone', '', { suggestion: 'Shown only when filled in' }),
      text('footer.compliance', 'Industries line', 'Industries: Mining & Energy · Defence · Environmental Monitoring'),
      text('footer.copyright', 'Copyright line', '© {year} 3XMAG Technologies Inc. All rights reserved.', { help: '{year} is replaced with the current year.' }),
    ],
  },
  ...SEO_PAGES.map(([route, label, title, description]) => ({
    id: `seo-${route}`, label: `Search listing: ${label}`, seoRoute: route, fields: [
      text(`seo.${route}.title`, 'Page title', title, { max: 60 }),
      long(`seo.${route}.description`, 'Meta description', description, { max: 160 }),
    ],
  })),
];

// ── flat registry ───────────────────────────────────────────────────────────

/** Which `section` a key is stored under in the site_content table. */
export const storeSectionFor = (key) => (key.startsWith('home.hero.') ? 'hero' : key.split('.')[0]);

const allFields = [];
for (const section of EDITOR_SECTIONS) {
  for (const t of section.tabs) {
    for (const f of t.fields) allFields.push({ ...f, section: storeSectionFor(f.key), editor: { section: section.id, tab: t.id, sectionLabel: section.label, tabLabel: t.label } });
  }
}
for (const group of GLOBAL_GROUPS) {
  for (const f of group.fields) allFields.push({ ...f, section: storeSectionFor(f.key), editor: { global: group.id, sectionLabel: 'Global & SEO', tabLabel: group.label } });
}

export const FIELD_LIST = allFields;
export const FIELDS = Object.fromEntries(allFields.map((f) => [f.key, f]));
export const IMAGE_FIELDS = allFields.filter((f) => f.type === 'image');

export const GALLERY_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'brand', label: 'Header / Footer' },
  { id: 'hero', label: 'Hero' },
  { id: 'methods', label: 'Methods' },
  { id: 'industries', label: 'Industries' },
  { id: 'drone', label: 'Drone' },
  { id: 'team', label: 'Team' },
  { id: 'other', label: 'About, Map & Wizard' },
];
