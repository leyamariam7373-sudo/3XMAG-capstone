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

const caseFile = (prefix, [title, challenge, solution, results]) => [
  text(`${prefix}.case_title`, 'Case file: title', title),
  long(`${prefix}.case_challenge`, 'Case file: challenge', challenge),
  long(`${prefix}.case_solution`, 'Case file: solution', solution),
  long(`${prefix}.case_results`, 'Case file: results', results),
];

// ── survey methods ──────────────────────────────────────────────────────────

const METHOD_TABS = [
  {
    slug: 'uav_mag', key: 'mag', route: 'method-uav-mag', label: 'UAV Aeromagnetics',
    homeTitle: 'UAV Aeromagnetics',
    homeDesc: 'High-resolution, sub-nanotesla triaxial magnetic anomaly mapping utilizing custom electromagnetically isolated drone frames. Detect structural contacts, shear zones, and geological formations hidden beneath thick overburden.',
    photo: '/method-mag.png', alt: 'UAV drone flying aeromagnetic survey grid with magnetic field data overlay',
    photoLabel: 'UAV Aeromagnetics sensor photo',
    tag: 'Subsurface Exploration', title: 'Sub-Nanotesla Triaxial Magnetic Mapping',
    overview: 'We mount triaxial cesium-vapor and fluxgate magnetometer payloads on custom electromagnetically isolated hexacopter frames. Active motor noise compensation enables sub-nanotesla sensitivity at low flight altitudes — delivering data quality that rivals traditional helicopter sweeps at a fraction of the cost.',
    cards: [
      ['Sub-Nanotesla Precision', 'Isolate geological anomalies at 0.1 nT sensitivity with real-time base station diurnal corrections.'],
      ['Zero Line Cutting', 'Autonomous flight grids completely bypass the environmental footprint and cost of ground grid clearance.'],
      ['Rapid Turnaround', 'Cover 200+ line-km daily with automated GIS-ready datasets within 48 hours.'],
    ],
    applications: [
      'Mineral exploration targeting beneath heavy overburden',
      'Buried unexploded ordnance (UXO) detection & dipole classification',
      'Fault, shear zone, and contact structural mapping',
      'Archaeological foundation & buried feature mapping',
      'Pipeline and buried utility corridor tracing',
    ],
    caseFile: ['Sudbury Copper-Nickel Exploration', 'Dense boreal forest and industrial mine EMI masked target contact zones.', 'Deployed active motor EMI compensation; flew 350 line-km at 30m altitude.', 'Mapped 1.2km magnetic anomaly with 2 confirmed drill-ready targets under 40m till.'],
  },
  {
    slug: 'lidar', key: 'lidar', route: 'method-lidar', label: 'Forestry LiDAR',
    homeTitle: 'LiDAR Terrain Profiling',
    homeDesc: 'High-density 3D point clouds penetrating dense canopy to generate bare-earth Digital Elevation Models and volumetric audits. Multi-return systems delivering centimeter-level vertical accuracy.',
    photo: '/method-lidar.png', alt: 'LiDAR point cloud visualization stripping forest canopy to reveal bare-earth terrain',
    photoLabel: 'Forestry LiDAR multi-return visual',
    tag: '3D Canopy & Topography', title: 'Multi-Return Point Cloud Analytics',
    overview: 'Our multi-return LiDAR payloads penetrate dense forest canopy to generate bare-earth Digital Elevation Models with centimeter-level vertical accuracy. Raw point clouds are converted into actionable metrics: tree height, basal area, crown diameter, biomass estimates, and timber volume.',
    cards: [
      ['Full Canopy Penetration', 'Multi-return pulses strip 95%+ closed canopy to expose true bare-earth topography.'],
      ['Automated Tree Metrics', 'Algorithmic extraction of individual tree heights, volumes, and stand densities.'],
      ['Carbon & Biomass Audits', 'Biomass outputs formatted for certified carbon offset compliance and REDD+ programs.'],
    ],
    applications: [
      'Commercial timber volume and yield inventory',
      'Carbon offset measurement and accreditation verification',
      'Watershed hydrology, runoff modeling, and contouring',
      'Powerline and pipeline corridor vegetation encroachment audits',
      'Slope stability, soil erosion, and landslide risk profiling',
    ],
    caseFile: ['Eastern Ontario Watershed Hydrology', 'Dense mixed-boreal canopy made ground contouring impossible across 450ha.', 'Acquired high-density LiDAR point clouds at 200 pts/m² across watershed grid.', 'Delivered 10cm contour DTMs pinpointing 12 runoff pathways and erosion zones.'],
  },
  {
    slug: 'radiometrics', key: 'radiometrics', route: 'method-radiometrics', label: 'Radiometrics & Thermal',
    homeTitle: 'Radiometry & Thermal',
    homeDesc: 'Multispectral and thermal infrared surface scanning for environmental site assessments, pipeline corridors, and moisture indices. Full spectral calibration against ground truth panels.',
    photo: '/method-thermal.png', alt: 'Thermal infrared false-color aerial scan of pipeline corridor showing temperature anomalies',
    photoLabel: 'Radiometrics & Thermal anomaly visual',
    tag: 'Remote Sensing', title: 'Multispectral & Infrared Radiometry',
    overview: 'We deploy multispectral and calibrated thermal infrared sensor payloads to map surface conditions across vast infrastructure corridors and agricultural grids. From pipeline leak detection to crop stress analysis, our acquisitions deliver environmental intelligence without manned aircraft costs.',
    cards: [
      ['Thermal Anomaly Detection', 'Pinpoint subsurface leaks, heat vents, and moisture seeps invisible to optical cameras.'],
      ['Multispectral Stress Indices', 'Generate NDVI, NDWI, and red-edge stress maps for crop and forest ecosystem health.'],
      ['Corridor Safety Audits', 'Continuous pipeline and utility sweeps flagging thermal hotspots and soil slips.'],
    ],
    applications: [
      'Pipeline and gas corridor thermal leak inspection',
      'Agricultural crop health, stress, and yield forecasting',
      'Wetland surface water pooling and hydrology mapping',
      'Industrial heat source and effluent monitoring',
      'Archaeological soil thermal contrast imaging',
    ],
    caseFile: ['Pipeline Corridor Right-of-Way Audit', 'Manual walking inspections of a 90km corridor delayed operations.', 'Flew thermal and multispectral sweeps at 60m AGL across the right-of-way.', 'Flagged 7 thermal anomalies and 23 encroachment zones in 3 flight days.'],
  },
];

const methodFields = (m) => [
  image(`methods.${m.slug}.photo`, m.photoLabel, m.photo, m.alt, 'methods', SIZE.wide),
  meta(`methods.${m.key}.tab`, 'Tab button label', m.label),
  meta(`methods.${m.key}.tag`, 'Category tag', m.tag),
  text(`methods.${m.key}.title`, 'Home page: capability title', m.homeTitle),
  long(`methods.${m.key}.desc`, 'Home page: capability description', m.homeDesc),
  text(`methods.${m.key}.page_title`, 'Method page: headline', m.title),
  long(`methods.${m.key}.page_overview`, 'Method page: overview', m.overview),
  meta(`methods.${m.key}.specs`, 'Sensor specs line', '', { suggestion: 'e.g. Cesium-vapor & fluxgate sensors · <0.1 nT noise floor' }),
  meta(`methods.${m.key}.use_cases`, 'Ideal use cases line', '', { suggestion: 'e.g. Base metal exploration, UXO clearance' }),
  ...blocks(`methods.${m.key}.card`, m.cards),
  list(`methods.${m.key}.applications`, 'Applications list', m.applications),
  ...caseFile(`methods.${m.key}`, m.caseFile),
];

// ── industries ──────────────────────────────────────────────────────────────

const SECTORS = [
  {
    id: 'mining', label: 'Mining', nav: 'Mining & Critical Minerals', title: 'Mining & Critical Minerals', tag: 'Subsurface Exploration',
    photo: '/sector-mining.png', accent: '/industry-mining-aerial.png', alt: 'Exploration survey across a mining tenure', photoLabel: 'Mining & Critical Minerals tile photo',
    extraLabel: 'Target minerals line', extraSuggestion: 'e.g. Nickel, Copper, Lithium, Gold, REEs',
    overview: 'We map structural boundaries, faults, and mineralized contacts hidden beneath thick overburden. Our low-altitude drone magnetics provide clean, high-resolution geodatasets that identify exploration targets faster and at lower costs than traditional helicopter sweeps.',
    cards: [
      ['Subsurface Precision', 'Isolate minute magnetic variations down to the sub-nanotesla level to trace target shear zones.'],
      ['Zero Line Cutting', 'Completely bypass the high costs and environmental footprint of cutting ground grid lines.'],
      ['Rapid Turnaround', 'Deploy automated flight grids to map hundreds of line-kilometers in days instead of weeks.'],
    ],
    applications: ['Structural mapping beneath heavy till and glacial overburden', 'Gold, copper, and nickel deposit geological targeting', 'Drill target prioritization and exploration lease scoping', 'Tailings containment monitoring and volumetric surveys'],
    caseFile: ['Sudbury Nickel-Copper Exploration Sweep', 'Industrial EMI grid noise and dense forest cover prevented traditional manned flights from mapping contact zones.', 'Deployed custom hexacopter arrays with active noise filters and digital compensation algorithms.', 'Mapped a clear 1.2km anomaly zone, identifying two drill-ready targets under 40 meters of till cover.'],
  },
  {
    id: 'defense', label: 'Defense', nav: 'Defense / Military / Government', title: 'Defense & Government', tag: 'Tactical Solutions',
    photo: '/sector-defense.png', accent: '/industry-defense-wetlands.png', alt: 'Survey drone sweep over a defense corridor', photoLabel: 'Defense & UXO Remediation tile photo',
    extraLabel: 'Capabilities line', extraSuggestion: 'e.g. Automated dipole modeling · Zero ground disturbance',
    overview: 'We integrate advanced triaxial fluxgate magnetometer arrays to locate buried legacy unexploded ordnance (UXO), map utilities, and verify military range safety grids, with a proven track record in complex Canadian terrain.',
    cards: [
      ['Micro-Magnetic Profiling', 'Highly sensitive detection capability for small metallic ordnance items.'],
      ['Tactical Security', 'Autonomous sweeps reduce human exposure in high-risk UXO and impact zones.'],
      ['Proven Capability', 'Validated methodologies that successfully map buried anomalies in challenging wetlands.'],
    ],
    applications: ['Buried unexploded ordnance (UXO) detection and classification', 'Historical military training range environmental remediation', 'Subsurface pipeline and metallic infrastructure tracing', 'Archaeological and historical foundation grid audits'],
    caseFile: ['Mer Bleue Wetlands UXO Validation', 'Scanning saturated, boggy marshland safely to map historical legacy ordnance dipoles.', 'Executed dense, low-altitude autonomous sweeps using our triaxial magnetometer UAV array.', 'Identified and cataloged distinct anomalies, verifying range boundaries with zero ground footprint.'],
  },
  {
    id: 'env', label: 'Environmental', nav: 'Environmental & Infrastructure', title: 'Environmental & Infrastructure', tag: 'Remote Sensing',
    photo: '/sector-env.png', accent: '/industry-env-forest.png', alt: 'Forestry canopy survey flight over wetland', photoLabel: 'Environmental & Forestry tile photo',
    extraLabel: 'Metrics line', extraSuggestion: 'e.g. Biomass estimation · Erosion monitoring',
    overview: 'We acquire high-density remote sensing data to map environmental resources, evaluate hydrology, and monitor infrastructure. Using multi-return LiDAR and thermal sensors, we deliver bare-earth models under canopy.',
    cards: [
      ['Canopy Penetration', 'Multi-return laser pulses strip thick forest crowns to reveal true ground contours.'],
      ['Ecosystem Tracking', 'Thermal and multispectral indices map vegetation health, moisture, and seeps.'],
      ['Infrastructure Safety', 'Continuous pipeline and powerline corridor audits to flag soil slips and vegetation.'],
    ],
    applications: ['Commercial timber volume calculations and carbon offset monitoring', 'Pipeline and transmission line right-of-way corridor safety audits', 'Wetland boundaries and surface water pooling hydrology models', 'Slope stability, erosion, and soil creep monitoring'],
    caseFile: ['Eastern Ontario Watershed Hydrology Grid', 'Densely forested runoff basins made ground hydrology audits and contouring impossible.', 'Conducted high-density LiDAR and multispectral drone flights over a 450-hectare grid.', 'Generated 10cm contour DTMs, pinpointing active runoff pathways and erosion risk spots.'],
  },
  {
    id: 'collab', label: 'Collaboration', nav: 'Special Collaboration Cases', title: 'Special Collaboration', tag: 'Research & R&D',
    photo: '/sector-collab.png', accent: '/industry-collab-lab.png', alt: 'Research team testing a magnetometer payload', photoLabel: 'Academic & Collaborative Research photo',
    extraLabel: 'Research focus & partners line', extraSuggestion: 'e.g. Carleton University quantum sensors',
    overview: 'We partner with leading academic research facilities, university labs, and aerospace engineering groups to test, calibrate, and flight-demonstrate experimental sensors, quantum magnetometers, and payloads.',
    cards: [
      ['Hardware Testing', 'Flexible payload mounts and custom telemetry systems to fly experimental sensors.'],
      ['EMI Isolation Calibration', 'Active motor noise logging to isolate payload sensors from electrical current.'],
      ['Validation Protocols', 'Coordinating structured test flights to benchmark and gather scientific datasets.'],
    ],
    applications: ['Quantum and atomic magnetometer payload flight calibration', 'Custom UAV payload bracket and gimbal stress-test flights', 'Scientific data collection for permafrost and glacial change research', 'Defense industry technology innovation demonstrator sweeps'],
    caseFile: ['Carleton University Quantum Calibration Trials', 'Measuring motor electrical current interference on high-sensitivity atomic magnetometer sensors.', 'Built a specialized non-magnetic composite extension boom and conducted active flight grids.', 'Calibrated active compensation filters, reducing noise floor below 0.3 nT under full motor load.'],
  },
];

const sectorFields = (s) => [
  image(`industries.${s.id}.photo`, s.photoLabel, s.photo, s.alt, 'industries', SIZE.hero),
  image(`industries.${s.id}.accent_photo`, `${s.label} page: side photo`, s.accent, `${s.title} operations`, 'industries', SIZE.tile),
  meta(`industries.${s.id}.nav_label`, 'Menu label (navigation dropdown)', s.nav),
  meta(`industries.${s.id}.tag`, 'Page tag', s.tag),
  text(`industries.${s.id}.title`, 'Sector heading (tile and page)', s.title),
  long(`industries.${s.id}.overview`, 'Page overview', s.overview),
  meta(`industries.${s.id}.highlight`, s.extraLabel, '', { suggestion: s.extraSuggestion }),
  ...blocks(`industries.${s.id}.card`, s.cards),
  list(`industries.${s.id}.applications`, 'Applications list', s.applications),
  ...caseFile(`industries.${s.id}`, s.caseFile),
];

// ── about: team, values, partners ───────────────────────────────────────────

const TEAM = [
  ['Pablo Arzate', 'Founder & Chief Geophysicist', 'Carleton University Earth Sciences graduate specializing in UAV sensor compensation algorithms and exploration geophysics.', '/hero-bg.png', 'Founder headshot'],
  ['Elena Rostova', 'Flight Operations & Safety Director', 'Licensed Transport Canada advanced UAV flight commander with 1,200+ commercial flight hours across remote Canadian terrain.', '/about-drone-field.png', 'Flight Ops Director headshot'],
  ['Dr. Marcus Vance', 'Sensor Systems & QC Lead', 'PhD in Quantum Magnetometry, specializing in atomic vapor cell stabilization and diurnal magnetic noise filtering.', '/about-sensor-detail.png', 'Lead Quantum Physicist headshot'],
];

const teamFields = TEAM.flatMap(([name, role, bio, photo, photoLabel], i) => [
  image(`about.team${i + 1}_photo`, `${photoLabel}: ${name}`, photo, name, 'team', SIZE.portrait),
  text(`about.team${i + 1}_name`, `Person ${i + 1}: name`, name),
  meta(`about.team${i + 1}_role`, `Person ${i + 1}: role`, role),
  long(`about.team${i + 1}_bio`, `Person ${i + 1}: biography`, bio),
]);

const VALUES = [
  ['Sub-Nanotesla Precision', 'We calibrate every sensor payload to isolate motor magnetic signatures, capturing variations down to the sub-nanotesla level.'],
  ['Safety & Autonomy First', 'By deploying autonomous low-altitude UAV flight grids, we completely remove operators from high-risk terrain traverses.'],
  ['Open Innovation', 'We partner with leading academic research centers and defense coalitions to test and benchmark next-generation magnetic arrays.'],
  ['Complete Integrity', 'We guarantee clean chains of custody, delivering survey-grade geotagged GIS formats ready for immediate drill scoping.'],
];

const PARTNERS = [
  ['Carleton University Science Labs', 'Quantum Sensor Benchmarking', 'Collaborating on miniature vapor-cell magnetometer field calibrations and payload stabilization.'],
  ['Invest Ottawa Innovation Hub', 'UAV Pilot Infrastructure', 'Piloting regional environmental remote sensing operations and geological dataset testing.'],
  ['Mer Bleue Wetlands Project', 'Triaxial Magnetometry Validation', 'Demonstrating drone-based magnetometer capabilities to detect legacy unexploded ordnance in Ottawa.'],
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
  ['Inquiry & Intake', 'Day 1-3', 'Client Action', 'Submit project requirements, industry details, locations, and existing datasets.', 'Technical intake review. Check airspace restrictions, regional weather patterns, and historical magnetic/geological reports.', 'Complete the interactive Project Inquiry form and provide coordinate bounds or shapefiles.', ['Preliminary flight feasibility report', 'Cost estimates and proposed scope options']],
  ['Scoping & Planning', 'Week 1', 'Joint Collaboration', 'Align on specific sensor suites, resolutions, flight parameters, and schedule.', 'Conduct drone flight path planning, select sensors (magnetometer, LIDAR, multispectral), and apply for flight waivers if needed.', 'Review and approve project scope, timeline, and security authorizations.', ['Project agreement contract', 'Detailed operations plan & safety matrix']],
  ['Data Collection / Field Operations', 'Week 2-3', '3XMAG Field Team', 'Deploy professional UAV pilots and technical crews to run high-resolution aerial scans.', 'Execute low-altitude autonomous flight grids. Perform daily calibration checks, base-station monitoring, and raw backup.', 'Provide site access permissions (or clear coordinate clearance for restricted military ranges).', ['Raw sensor logs', 'Raw aerial orthophoto blocks', 'Base station correction logs']],
  ['Processing & Analytics', 'Week 4', '3XMAG Processing Lab', 'Filter noise, align sensor logs, build elevation models, and extract subsurface magnetic fields.', 'Perform flight orthorectification, point cloud cleaning, diurnal magnetic correction, and subsurface anomaly extraction.', 'Optional review of preliminary elevation mesh or raw magnetics outline.', ['Digital Elevation Model (DEM)', 'Magnetic anomaly contour maps', 'Subsurface structural models']],
  ['Insights Delivery', 'Week 5', 'Final Delivery', 'Transfer high-precision analysis reports and production-ready CAD/GIS assets.', 'Host final technical presentation. Deliver geotagged spatial files, magnetic maps, and forestry inventory indexes.', 'Integrate 3XMAG files into internal geological databases, engineering models, or surveillance software.', ['Comprehensive analysis PDF report', 'Production GIS files (Shapefile, GeoTIFF, LAS point cloud)']],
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
  ['Project Scope', 'Where is the project and what do you want to achieve? Upload your area-of-interest file here.'],
  ['Project Requirements', 'Which services do you need, and what data already exists?'],
  ['Additional Information', 'Add a message or anything else we should know before we reply.'],
];

// ── search engine listings ──────────────────────────────────────────────────

export const SEO_PAGES = [
  ['home', 'Home', '3XMAG | UAV Geophysical Surveying & Remote Sensing', 'High-resolution UAV geophysical surveying and remote sensing for mining, defense, environmental monitoring, and infrastructure projects in Canada and North America.'],
  ['about', 'About', 'About 3XMAG | UAV Survey Technology', 'Learn about 3XMAG Technologies Inc., our high-resolution aerial sensing mission, engineering principles, and research partnerships.'],
  ['procedures', 'Procedures', 'Survey Procedures & Data Integrity | 3XMAG', 'Explore 3XMAG survey procedures, operational safety, data quality controls, and delivery workflows for geophysical and remote sensing projects.'],
  ['methods', 'Methods', 'UAV Survey Methods & Capabilities | 3XMAG', 'Explore 3XMAG UAV aeromagnetics, LiDAR terrain profiling, multispectral imagery, and thermal remote sensing capabilities.'],
  ['method-uav-mag', 'UAV Aeromagnetics', 'UAV Aeromagnetics | Sub-Nanotesla Magnetic Mapping', 'High-sensitivity UAV aeromagnetic surveys for mineral exploration, UXO detection, structural mapping, and buried infrastructure.'],
  ['method-lidar', 'Forestry LiDAR', 'Forestry LiDAR Mapping | 3XMAG', 'Multi-return LiDAR terrain profiling, canopy penetration, and biomass analytics for forestry, hydrology, and infrastructure projects.'],
  ['method-radiometrics', 'Radiometrics', 'Radiometrics & Thermal Surveys | 3XMAG', 'Multispectral and thermal remote sensing for pipeline monitoring, crop health, environmental mapping, and infrastructure inspections.'],
  ['client-mining', 'Mining', 'Mining & Critical Minerals Surveying | 3XMAG', 'High-resolution UAV magnetic surveys for critical mineral exploration, structural mapping, and drill-target prioritization.'],
  ['client-defense', 'Defense', 'Defense & Government Surveying | 3XMAG', 'Autonomous UAV surveys for buried ordnance detection, military range safety, infrastructure tracing, and environmental remediation.'],
  ['client-env', 'Environmental', 'Environmental & Infrastructure Remote Sensing | 3XMAG', 'LiDAR, thermal, and multispectral drone surveys for hydrology, forestry, infrastructure, and environmental monitoring.'],
  ['client-collab', 'Collaboration', 'Research & Collaboration UAV Projects | 3XMAG', 'Collaborative UAV sensor testing, quantum magnetometer calibration, and aerospace research led by 3XMAG Technologies Inc.'],
  ['case-studies', 'Case Studies', 'Geophysical Case Studies | 3XMAG', 'Case studies and survey deliverables from 3XMAG UAV geophysical and remote sensing projects.'],
  ['contact', 'Contact', 'Contact 3XMAG | Project Consultation', 'Request a consultation for UAV geophysical surveys, LiDAR mapping, radiometrics, and remote sensing projects.'],
];

// ── the editor layout (section -> tabs -> fields) ───────────────────────────
// route + anchor = where the live preview goes when the section or tab is opened.

const tab = (id, label, route, anchor, fields) => ({ id, label, route, anchor, fields });

const LOREM_SHORT = 'Standard flight sweeps are designed using automated ground control stations, ensuring uniform line spacing and safety compliance.';
const LOREM_LONG = 'Every UAV survey follows a strict multi-phase operational protocol. We handle the complete pipeline: starting from initial airspace safety audits, coordinating flight waivers with Transport Canada or the FAA, executing low-altitude autonomous sensor sweeps, and performing post-flight geomagnetic corrections and elevation modeling.';

export const EDITOR_SECTIONS = [
  {
    id: 'header', label: 'Header & Branding', description: 'Logos and navigation menu',
    tabs: [tab('main', 'Header', 'home', 'top', [
      image('header.brand_logo_light', 'Light navbar logo', '', '3XMAG Technologies logo', 'brand', SIZE.logo, { note: 'Replaces the text wordmark in the top bar.' }),
      image('header.brand_logo_dark', 'Dark / contrast logo', '', '3XMAG Technologies logo', 'brand', SIZE.logo, { note: 'Shown at the top of the mobile menu.' }),
      meta('header.nav_home', 'Menu: Home', 'Home'),
      meta('header.nav_about', 'Menu: About', 'About'),
      meta('header.nav_methods', 'Menu: Methods', 'Methods'),
      meta('header.nav_industries', 'Menu: Industries', 'Industries'),
      meta('header.nav_all_methods', 'Mobile menu: all methods', 'All Survey Methods'),
      meta('header.cta_consultation', 'Contact link', 'Contact'),
      meta('header.cta_mobile', 'Mobile menu button', 'Contact Us →'),
    ])],
  },
  {
    id: 'hero', label: 'Home / Hero', description: 'Landing headline, badges, buttons and backdrop',
    tabs: [
      tab('main', 'Hero', 'home', 'hero', [
        image('home.hero.bg_image', 'Hero cinematic backdrop photo', '/hero-bg.png', '3XMAG survey drone flying over terrain', 'hero', SIZE.hero),
        long('home.hero.title', 'Main headline', 'High-Resolution\nUAV Geophysical\nSurveying', { max: 80, help: 'Each new line starts a new headline line.' }),
        meta('home.hero.badge_autonomy', 'Badge: claim', 'Autonomy For Every Survey'),
        meta('home.hero.badge_est', 'Badge: founded', 'Est. 2018'),
        meta('home.hero.location', 'Badge: location', 'Ottawa, Canada'),
        meta('home.hero.cta_methods', 'Hero button', 'Explore Methods'),
      ]),
      tab('banner', 'Call-to-action banner', 'home', 'contact', [
        text('wizard.header_title', 'Banner headline (all pages)', 'Ready to launch your aerial survey operation?', { max: 90 }),
        meta('home.hero.cta_contact', 'Banner button', 'Contact Us'),
        meta('methods.common.cta', 'Banner button on the Methods page', 'Contact Operations'),
        meta('procedures.cta', 'Button on the Procedures page', 'Inquire Now'),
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
        long('about.subtitle', 'Page subtitle', 'We specialize in custom multi-sensor UAV integrations, delivering survey-grade geospatial and subsurface data for resource exploration, defense, and environmental monitoring.'),
        text('about.story_heading', 'Story heading', 'Our Background'),
        long('about.story', 'Company story', 'Founded by Carleton University graduate Pablo Arzate, 3XMAG Technologies Inc. was established in Ottawa, Canada, to address the high costs and safety hazards associated with regional manned helicopter flights and manual ground surveys.\n\nBy designing active motor isolation systems and mounting sensitive triaxial magnetic arrays on lightweight drones, we successfully introduced survey-grade diagnostics to mineral exploration, defense remediation, and forestry canopy audits.'),
        text('about.mission_heading', 'Mission heading', 'Our Mission'),
        long('about.mission', 'Mission statement', '"To make high-resolution geophysical and remote sensing insights safe, accessible, and immediately actionable using autonomous drone technology."'),
        list('about.mission_points', 'Mission points', ['Deliver scientific-grade subsurface datasets.', 'Map legacy unexploded ordnance to protect land safety.', 'Automate low-altitude sweeps to replace ground grid crawls.']),
        meta('about.sensor_caption', 'Sensor photo caption', 'Triaxial Fluxgate Array'),
        long('about.banner_text', 'Wide banner text', 'Deployed Across\nCanada & North America'),
      ]),
      tab('team', 'Team', 'about', 'about-team', [
        meta('about.team_badge', 'Section label', 'Leadership'),
        text('about.team_heading', 'Section heading', 'Geophysics & Operations Team'),
        long('about.team_subtitle', 'Section subtitle', 'Pioneering autonomous sensing algorithms and aerial data integrity.'),
        ...teamFields,
      ]),
      tab('values', 'Core Values', 'about', 'about-values', [
        meta('about.values_badge', 'Section label', 'Core Principles'),
        text('about.values_heading', 'Section heading', 'What Drives Our Engineering'),
        ...VALUES.flatMap(([t, d], i) => [
          text(`about.val${i + 1}_title`, `Value ${i + 1}: title`, t),
          long(`about.val${i + 1}_desc`, `Value ${i + 1}: description`, d),
        ]),
      ]),
      tab('partners', 'Partnerships', 'about', 'about-partners', [
        meta('about.partners_badge', 'Section label', 'R&D Network'),
        text('about.partners_heading', 'Section heading', 'Research & Industry Partnerships'),
        long('about.partners_subtitle', 'Section subtitle', 'Collaborating with academic institutes and scientific panels to push remote sensing boundaries.'),
        ...PARTNERS.flatMap(([org, project, summary], i) => [
          text(`about.partner${i + 1}_org`, `Partner ${i + 1}: organisation`, org),
          meta(`about.partner${i + 1}_project`, `Partner ${i + 1}: project`, project),
          long(`about.partner${i + 1}_summary`, `Partner ${i + 1}: summary`, summary),
        ]),
      ]),
    ],
  },
  {
    id: 'methods', label: 'Survey Methods', description: 'The three core sensor methods',
    tabs: [
      tab('overview', 'Overview', 'home', 'methods', [
        meta('methods.overview.badge', 'Home: section label', 'Capabilities'),
        long('methods.overview.heading', 'Home: section heading', 'High-Resolution\nProducts & Services'),
        long('methods.overview.desc', 'Home: section summary', 'We deploy custom-engineered, multi-sensor UAV payloads with active EMI motor isolation — bridging the gap between low-resolution satellite sweeps and expensive manned flight programs.'),
        meta('methods.overview.link', 'Home: row link text', 'Learn More →'),
        meta('methods.common.label', 'Methods page: label', 'Survey Technologies'),
        text('methods.common.title', 'Methods page: title', 'Methods & Capabilities'),
        meta('methods.common.cards_badge', 'Cards label', 'Key Advantages'),
        meta('methods.common.apps_badge', 'Applications label', 'Applications'),
        text('methods.common.apps_heading', 'Applications heading', 'Primary Deployments'),
        meta('methods.common.case_badge', 'Case file label', 'Case File'),
      ]),
      ...METHOD_TABS.map((m) => tab(m.slug, m.label, m.route, 'method-detail', methodFields(m))),
    ],
  },
  {
    id: 'industries', label: 'Industries & Solutions', description: 'The four sector tiles and pages',
    tabs: [
      ...SECTORS.map((s) => tab(s.id, s.label, `client-${s.id}`, 'client-page', sectorFields(s))),
      tab('common', 'Shared headings', 'client-mining', 'client-page', [
        meta('industries.common.back', 'Back button', 'Back to Homepage'),
        meta('industries.common.cards_badge', 'Cards label', 'Key Benefits'),
        text('industries.common.cards_heading', 'Cards heading', 'Core Operational Advantages'),
        meta('industries.common.apps_badge', 'Applications label', 'Applications'),
        text('industries.common.apps_heading', 'Applications heading', 'Primary Sector Use Cases'),
        meta('industries.common.case_badge', 'Case file label', 'Case File'),
        meta('industries.common.challenge_heading', 'Challenge card heading', 'Operating Obstacle'),
        meta('industries.common.solution_heading', 'Solution card heading', 'Deployed Methodology'),
        meta('industries.common.results_heading', 'Results card heading', 'Verified Deliverables'),
      ]),
    ],
  },
  {
    id: 'hardware', label: 'Drone Hardware', description: '3XMAG-X6 section and 3D inspector',
    tabs: [
      tab('aircraft', 'Aircraft', 'home', 'drone', [
        image('hardware.drone.photo_main', 'Front-quarter aircraft photo', '', '3XMAG-X6 survey hexacopter, front quarter', 'drone', SIZE.tile),
        image('hardware.drone.photo_frame', 'Carbon-fibre hexacopter frame detail', '', 'Carbon-fibre hexacopter frame detail', 'drone', SIZE.tile),
        image('hardware.drone.photo_sensor', 'Triaxial fluxgate magnetometer boom payload', '', 'Triaxial fluxgate magnetometer boom payload', 'drone', SIZE.tile),
        image('hardware.drone.photo_avionics', 'Avionics & motor decoupling schematic', '', 'Avionics and motor decoupling schematic', 'drone', SIZE.tile),
        meta('hardware.drone.badge', 'Section label', 'Subsurface Intelligence'),
        text('hardware.drone.model_name', 'Aircraft name', '3XMAG-X6 Survey Drone'),
        long('hardware.drone.description', 'Aircraft summary', 'Interactive hardware inspector — custom composite hexacopter with active blue-gimbal magnetometer array.'),
        meta('hardware.drone.wingspan', 'Spec: wingspan', '', { suggestion: 'e.g. 1,650 mm (carbon composite)' }),
        meta('hardware.drone.endurance', 'Spec: endurance', '', { suggestion: 'e.g. 55 minutes' }),
        meta('hardware.drone.payload_capacity', 'Spec: payload', '', { suggestion: 'e.g. 8.5 kg isolated payload' }),
        meta('hardware.drone.noise_compensation', 'Spec: noise compensation', '', { suggestion: 'e.g. <0.1 nT noise floor' }),
        meta('hardware.drone.flight_speed', 'Spec: survey speed', '', { suggestion: 'e.g. 10–14 m/s' }),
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
    id: 'cases', label: 'Case Study Headings', description: 'Headings only. Write and publish case studies under "Case Studies" in the menu.',
    tabs: [
      tab('heading', 'Home and case study page', 'home', 'cases', [
        meta('cases.section.badge', 'Section label', 'Case Files'),
        text('cases.section.heading', 'Home page heading', 'Priority Engagements'),
        meta('cases.section.all', '"All" button', 'All Case Studies'),
        meta('cases.section.read', 'Tile link text', 'Read Case Study →'),
      ]),
      tab('page', 'Case studies page', 'case-studies', 'case-studies', [
        text('cases.page.title', 'Page title', 'Geophysical Case Studies & Survey Deliverables'),
        long('cases.page.intro', 'Page introduction', '', { suggestion: 'Optional introduction under the title.' }),
        text('cases.page.related', 'Heading on industry pages', 'Related Case Studies'),
      ]),
    ],
  },
  {
    id: 'map', label: 'Operations Map', description: 'Map headings. Pins are edited in Map Management',
    tabs: [tab('main', 'Map section', 'home', 'map', [
      image('map.reference_photo', 'Operations footprint reference graphic', '', 'Survey operations footprint', 'other', SIZE.wide),
      meta('map.badge', 'Section label', 'Field Operations'),
      text('map.headline', 'Heading', 'Survey Operations Map'),
      long('map.subhead', 'Subtitle', 'Explore field deployments across Canada and North America. Click any pin to view project details.'),
      long('map.disclaimer', 'Privacy disclaimer', '', { suggestion: 'e.g. Coordinates are generalized to protect confidential sites.' }),
    ])],
  },
  {
    id: 'procedures', label: 'Procedures Page', description: 'The /procedures page and delivery timeline',
    tabs: [
      tab('page', 'Page copy', 'procedures', 'procedures', [
        meta('procedures.badge', 'Hero label', 'Standard Operations'),
        text('procedures.title', 'Hero title', 'Methods & Procedures'),
        long('procedures.intro', 'Hero paragraph', LOREM_LONG),
        text('procedures.framework_heading', 'Framework heading', 'Operational Framework & Data Integrity'),
        long('procedures.framework_p1', 'Framework paragraph 1', LOREM_LONG),
        long('procedures.framework_p2', 'Framework paragraph 2', LOREM_LONG),
        meta('procedures.methods_badge', 'Methods label', 'Methodology'),
        text('procedures.methods_heading', 'Methods heading', 'Telemetry & Survey Methods'),
        long('procedures.methods_subtitle', 'Methods subtitle', LOREM_SHORT),
        text('procedures.method1_title', 'Method card 1: title', 'UAV Aeromagnetics'),
        long('procedures.method1_desc', 'Method card 1: description', LOREM_SHORT),
        text('procedures.method2_title', 'Method card 2: title', 'Forestry LiDAR Analytics'),
        long('procedures.method2_desc', 'Method card 2: description', LOREM_SHORT),
        text('procedures.method3_title', 'Method card 3: title', 'Environmental Radiometrics'),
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
      meta('wizard.page_label', 'Page label', 'Project Intake'),
      text('wizard.page_title', 'Page title', 'Start a Consultation'),
      long('wizard.subtitle', 'Page introduction', 'Tell us about your project in {steps} short steps. Your answers are saved as you go, so you can go back at any time without losing anything.', { help: '{steps} is replaced with the number of steps.' }),
      ...WIZARD_STEPS.flatMap(([title, blurb], i) => [
        text(`wizard.step${i + 1}_title`, `Step ${i + 1}: heading`, title),
        long(`wizard.step${i + 1}_blurb`, `Step ${i + 1}: instructions`, blurb),
      ]),
      text('wizard.success_title', 'After submitting: heading', 'Inquiry Received'),
      long('wizard.success_message', 'After submitting: next steps', 'Our team will review it and get back to you as soon as possible.'),
    ])],
  },
  {
    id: 'footer', label: 'Footer & Compliance', description: 'Footer logos, badges and links',
    tabs: [tab('main', 'Footer', 'home', 'footer', [
      image('footer.secondary_logo', 'Secondary footer logo', '', '3XMAG secondary logo', 'brand', SIZE.logo, { note: 'Replaces the text wordmark in the footer.' }),
      image('footer.cert_badge', 'Transport Canada certification badge', '', 'Transport Canada compliant UAV operations badge', 'brand', SIZE.badge, { note: 'Upload only a badge 3XMAG is authorised to display.' }),
      image('footer.partner_badge', 'Carleton University research partner badge', '', 'Carleton University research partner', 'brand', SIZE.badge, { note: 'Upload only a badge 3XMAG is authorised to display.' }),
      meta('footer.link_cases', 'Link: Case Studies', 'Case Studies'),
      meta('footer.link_mining', 'Link: Mining', 'Mining'),
      meta('footer.link_defense', 'Link: Defense', 'Defense'),
      meta('footer.link_env', 'Link: Environmental', 'Environmental'),
      meta('footer.link_admin', 'Link: Admin', 'Admin'),
    ])],
  },
];

/** The "Global & SEO" screen. */
export const GLOBAL_GROUPS = [
  {
    id: 'brand', label: 'Brand titles', fields: [
      text('header.brand_name', 'Top bar wordmark', '3XMAG Technologies', { help: 'Used when no navbar logo is uploaded.' }),
      text('footer.brand', 'Footer wordmark', '3XMAG Technologies', { help: 'Used when no footer logo is uploaded.' }),
    ],
  },
  {
    id: 'contact', label: 'Contact information & legal', fields: [
      text('footer.address', 'Address', 'Ottawa, Ontario, Canada · Carleton Technology & Innovation Hub'),
      text('footer.email', 'Contact email', 'contact@3xmag.ca'),
      text('footer.phone', 'Phone', '+1 (613) 555-0199'),
      text('footer.compliance', 'Regulatory notice', 'Transport Canada Compliant UAV Operations · SFOC Compliant Airspace Clearances'),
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
