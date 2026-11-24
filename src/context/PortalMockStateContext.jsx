import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  fetchProjectsFromSupabase,
  saveProjectInSupabase,
  toggleMapDisplayInSupabase,
  deleteProjectFromSupabase,
  fetchSiteContentFromSupabase,
  publishContentToSupabase
} from '../lib/supabaseService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const PortalMockStateContext = createContext(null);

export const SECTORS = {
  mining: { id: 'mining', label: 'Mining & Minerals', color: '#eab308' },
  defense: { id: 'defense', label: 'Defense & Government', color: '#ef4444' },
  env: { id: 'env', label: 'Environmental', color: '#22c55e' },
  collab: { id: 'collab', label: 'Collaboration', color: '#0a84ff' },
};

export const INITIAL_PROJECTS = [
  {
    id: 'p1',
    title: 'Sudbury Nickel-Copper Sweep',
    sector: 'mining',
    method: 'UAV Aeromagnetics',
    location: 'Sudbury, ON, Canada',
    lat: 46.49,
    lng: -80.99,
    show_on_map: true,
    pin_color: '#eab308',
    status: 'active',
    stage: 'processing', // 'planning' | 'data_collection' | 'processing' | 'delivery'
    start_date: '2026-03-15',
    expected_delivery: '2026-05-30',
    project_lead: 'Pablo Arzate',
    contact_email: 'pablo@3xmag.ca',
    timeline: '3-6 Months',
    budget: '$50,000 – $100,000',
    public_summary: 'Mapped a 1.2km anomaly zone identifying two drill-ready nickel-copper targets under 40m of glacial till.',
    private_details: 'Client confidential: drill assay targets #SN-04 and #SN-09 confirmed. Flight waiver TC-ONT-8832 approved.',
  },
  {
    id: 'p2',
    title: 'Mer Bleue Ordnance Mapping',
    sector: 'defense',
    method: 'UAV Magnetics',
    location: 'Ottawa, ON, Canada',
    lat: 45.39,
    lng: -75.49,
    show_on_map: true,
    pin_color: '#ef4444',
    status: 'active',
    stage: 'delivery',
    start_date: '2026-01-10',
    expected_delivery: '2026-04-15',
    project_lead: 'Pablo Arzate',
    contact_email: 'pablo@3xmag.ca',
    timeline: '1-3 Months',
    budget: '$100,000+',
    public_summary: 'Scanned Ottawa wetlands using triaxial magnetometer array to map legacy ordnance anomalies with zero ground footprint.',
    private_details: 'DND Liaison: Major R. Vance. Range safety sign-off pending final QA audit.',
  },
  {
    id: 'p3',
    title: 'Ottawa Biomass & Volume Audit',
    sector: 'env',
    method: 'LiDAR Analytics',
    location: 'Ottawa Region, ON, Canada',
    lat: 45.42,
    lng: -75.70,
    show_on_map: true,
    pin_color: '#22c55e',
    status: 'active',
    stage: 'data_collection',
    start_date: '2026-04-01',
    expected_delivery: '2026-06-20',
    project_lead: 'Elena Rostova',
    contact_email: 'elena@3xmag.ca',
    timeline: '3-6 Months',
    budget: '$25,000 – $50,000',
    public_summary: 'Deployed multi-return LiDAR arrays over 450ha of commercial forestry grids mapping canopy metrics and biomass indices.',
    private_details: 'Forestry harvest planning unit B-12. Canopy penetration 96.4%.',
  },
  {
    id: 'p4',
    title: 'Carleton Quantum Calibration',
    sector: 'collab',
    method: 'Research & Calibration',
    location: 'Ottawa, ON, Canada',
    lat: 45.38,
    lng: -75.70,
    show_on_map: true,
    pin_color: '#0a84ff',
    status: 'active',
    stage: 'planning',
    start_date: '2026-05-10',
    expected_delivery: '2026-08-30',
    project_lead: 'Dr. Marcus Vance',
    contact_email: 'marcus@3xmag.ca',
    timeline: '6-12 Months',
    budget: '$50,000 – $100,000',
    public_summary: 'Calibrated active compensation filters for atomic magnetometers, reducing noise floor below 0.3 nT under full motor load.',
    private_details: 'Joint Carleton NSERC Grant #8841. Payload bracket revision 4B.',
  },
  {
    id: 'p5',
    title: 'Timmins Gold Target Survey',
    sector: 'mining',
    method: 'UAV Aeromagnetics',
    location: 'Timmins, ON, Canada',
    lat: 48.47,
    lng: -81.33,
    show_on_map: false,
    pin_color: '#eab308',
    status: 'active',
    stage: 'planning',
    start_date: '2026-06-01',
    expected_delivery: '2026-07-25',
    project_lead: 'Pablo Arzate',
    contact_email: 'pablo@3xmag.ca',
    timeline: '1-3 Months',
    budget: '$50,000 – $100,000',
    public_summary: 'High-resolution aeromagnetic survey to delineate gold-bearing shear zones in the Abitibi Greenstone Belt.',
    private_details: 'Pending regional permit approvals for northern zone flyover.',
  },
  {
    id: 'p6',
    title: 'St. Lawrence Watershed Hydrology',
    sector: 'env',
    method: 'LiDAR + Multispectral',
    location: 'St. Lawrence River Basin, NY',
    lat: 44.70,
    lng: -76.10,
    show_on_map: false,
    pin_color: '#22c55e',
    status: 'active',
    stage: 'data_collection',
    start_date: '2026-05-01',
    expected_delivery: '2026-07-15',
    project_lead: 'Elena Rostova',
    contact_email: 'elena@3xmag.ca',
    timeline: '3-6 Months',
    budget: '$25,000 – $50,000',
    public_summary: 'Generated 10cm contour DTMs over densely forested runoff basins, pinpointing active erosion pathways.',
    private_details: 'Cross-border flight authorizations coordinated with FAA.',
  },
  {
    id: 'p7',
    title: 'Petawawa Range Safety Grid',
    sector: 'defense',
    method: 'UAV Magnetics',
    location: 'Petawawa, ON, Canada',
    lat: 45.90,
    lng: -77.30,
    show_on_map: false,
    pin_color: '#ef4444',
    status: 'archived',
    stage: 'delivery',
    start_date: '2025-08-01',
    expected_delivery: '2025-10-30',
    project_lead: 'Pablo Arzate',
    contact_email: 'pablo@3xmag.ca',
    timeline: 'Under 1 month',
    budget: '$100,000+',
    public_summary: 'Systematic magnetic anomaly grid sweep to certify military training range safety boundaries.',
    private_details: 'Archived project. Deliverables accepted by base operations in October 2025.',
  }
];

export const INITIAL_SITE_CONTENT = {
  header: {
    'header.brand_name': {
      label: 'Brand Title',
      type: 'text',
      draft: '3XMAG TECHNOLOGIES',
      published: '3XMAG TECHNOLOGIES',
    },
    'header.nav_solutions': {
      label: 'Nav Link: Solutions',
      type: 'text',
      draft: 'SOLUTIONS',
      published: 'SOLUTIONS',
    },
    'header.nav_tech': {
      label: 'Nav Link: Technology',
      type: 'text',
      draft: 'TECHNOLOGY',
      published: 'TECHNOLOGY',
    },
    'header.nav_map': {
      label: 'Nav Link: Operations Map',
      type: 'text',
      draft: 'MAP',
      published: 'MAP',
    },
    'header.nav_about': {
      label: 'Nav Link: About',
      type: 'text',
      draft: 'ABOUT',
      published: 'ABOUT',
    },
    'header.cta_consultation': {
      label: 'Primary CTA Button',
      type: 'text',
      draft: 'REQUEST MISSION QUOTE',
      published: 'REQUEST MISSION QUOTE',
    },
    'header.brand_logo_light': {
      label: 'Brand Logo (Light Header)',
      type: 'image',
      draft: '/3xmag-logo.png',
      published: '/3xmag-logo.png',
      alt: '3XMAG Technologies Inc. Logo Light',
    },
    'header.brand_logo_dark': {
      label: 'Brand Logo (Dark / Contrast)',
      type: 'image',
      draft: '/3xmag-logo.png',
      published: '/3xmag-logo.png',
      alt: '3XMAG Technologies Inc. Logo Dark',
    },
  },
  hero: {
    'home.hero.title': {
      label: 'Main Headline',
      type: 'richtext',
      draft: 'High-Resolution\nUAV Geophysical\nSurveying',
      published: 'High-Resolution\nUAV Geophysical\nSurveying',
    },
    'home.hero.subhead': {
      label: 'Sub-headline / Positioning',
      type: 'richtext',
      draft: 'Autonomous sub-nanotesla aeromagnetics, multi-return LiDAR, and radiometric remote sensing engineered for mineral exploration, UXO remediation, and environmental analytics.',
      published: 'Autonomous sub-nanotesla aeromagnetics, multi-return LiDAR, and radiometric remote sensing engineered for mineral exploration, UXO remediation, and environmental analytics.',
    },
    'home.hero.badge_autonomy': {
      label: 'Badge: Autonomy Claim',
      type: 'text',
      draft: 'AUTONOMY FOR EVERY SURVEY',
      published: 'AUTONOMY FOR EVERY SURVEY',
    },
    'home.hero.badge_est': {
      label: 'Badge: Founded Year',
      type: 'text',
      draft: 'EST. 2018',
      published: 'EST. 2018',
    },
    'home.hero.location': {
      label: 'Base Location Badge',
      type: 'text',
      draft: 'OTTAWA, CANADA',
      published: 'OTTAWA, CANADA',
    },
    'home.hero.cta_methods': {
      label: 'CTA Button: Methods',
      type: 'text',
      draft: 'Explore Methods',
      published: 'Explore Methods',
    },
    'home.hero.cta_contact': {
      label: 'CTA Button: Contact',
      type: 'text',
      draft: 'Contact Us',
      published: 'Contact Us',
    },
    'home.hero.bg_image': {
      label: 'Hero Background Drone Photo',
      type: 'image',
      draft: '/hero-bg.png',
      published: '/hero-bg.png',
      alt: 'Cinematic 3XMAG survey drone flying at low altitude over terrain',
    },
  },
  about: {
    'about.title': {
      label: 'About Page Title',
      type: 'text',
      draft: 'Pioneering High-Resolution Aerial Diagnostics',
      published: 'Pioneering High-Resolution Aerial Diagnostics',
    },
    'about.subtitle': {
      label: 'About Page Subtitle',
      type: 'richtext',
      draft: 'We specialize in custom multi-sensor UAV integrations, delivering survey-grade geospatial and subsurface data for resource exploration, defense, and environmental monitoring.',
      published: 'We specialize in custom multi-sensor UAV integrations, delivering survey-grade geospatial and subsurface data for resource exploration, defense, and environmental monitoring.',
    },
    'about.story': {
      label: 'Company Story & Origin',
      type: 'richtext',
      draft: 'Founded by Carleton University graduate Pablo Arzate, 3XMAG Technologies Inc. was established in Ottawa, Canada, to address the high costs and safety hazards associated with regional manned helicopter flights and manual ground surveys. By designing active motor isolation systems and mounting sensitive triaxial magnetic arrays on lightweight drones, we successfully introduced survey-grade diagnostics to mineral exploration, defense remediation, and forestry canopy audits.',
      published: 'Founded by Carleton University graduate Pablo Arzate, 3XMAG Technologies Inc. was established in Ottawa, Canada, to address the high costs and safety hazards associated with regional manned helicopter flights and manual ground surveys. By designing active motor isolation systems and mounting sensitive triaxial magnetic arrays on lightweight drones, we successfully introduced survey-grade diagnostics to mineral exploration, defense remediation, and forestry canopy audits.',
    },
    'about.mission': {
      label: 'Mission Statement',
      type: 'richtext',
      draft: '"To make high-resolution geophysical and remote sensing insights safe, accessible, and immediately actionable using autonomous drone technology."',
      published: '"To make high-resolution geophysical and remote sensing insights safe, accessible, and immediately actionable using autonomous drone technology."',
    },
    'about.feature_photo': {
      label: 'About Section Feature Photo',
      type: 'image',
      draft: '/about-drone-field.png',
      published: '/about-drone-field.png',
      alt: '3XMAG UAV survey drone flying over Canadian Shield terrain',
    },
    'about.sensor_photo': {
      label: 'Sensor Array Detail Photo',
      type: 'image',
      draft: '/about-sensor-detail.png',
      published: '/about-sensor-detail.png',
      alt: 'Triaxial fluxgate magnetometer boom payload detail',
    },
    // Core Values
    'about.val1_title': { label: 'Value 1 Title', type: 'text', draft: 'Sub-Nanotesla Precision', published: 'Sub-Nanotesla Precision' },
    'about.val1_desc': { label: 'Value 1 Description', type: 'text', draft: 'We calibrate every sensor payload to isolate motor magnetic signatures, capturing variations down to the sub-nanotesla level.', published: 'We calibrate every sensor payload to isolate motor magnetic signatures, capturing variations down to the sub-nanotesla level.' },
    'about.val2_title': { label: 'Value 2 Title', type: 'text', draft: 'Safety & Autonomy First', published: 'Safety & Autonomy First' },
    'about.val2_desc': { label: 'Value 2 Description', type: 'text', draft: 'By deploying autonomous low-altitude UAV flight grids, we completely remove operators from high-risk terrain traverses.', published: 'By deploying autonomous low-altitude UAV flight grids, we completely remove operators from high-risk terrain traverses.' },
    'about.val3_title': { label: 'Value 3 Title', type: 'text', draft: 'Open Innovation', published: 'Open Innovation' },
    'about.val3_desc': { label: 'Value 3 Description', type: 'text', draft: 'We partner with leading academic research centers and defense coalitions to test and benchmark next-generation magnetic arrays.', published: 'We partner with leading academic research centers and defense coalitions to test and benchmark next-generation magnetic arrays.' },
    'about.val4_title': { label: 'Value 4 Title', type: 'text', draft: 'Complete Integrity', published: 'Complete Integrity' },
    'about.val4_desc': { label: 'Value 4 Description', type: 'text', draft: 'We guarantee clean chains of custody, delivering survey-grade geotagged GIS formats ready for immediate drill scoping.', published: 'We guarantee clean chains of custody, delivering survey-grade geotagged GIS formats ready for immediate drill scoping.' },
    // Team Members
    'about.team1_name': { label: 'Team Lead 1 Name', type: 'text', draft: 'Pablo Arzate', published: 'Pablo Arzate' },
    'about.team1_role': { label: 'Team Lead 1 Role', type: 'text', draft: 'Founder & Chief Geophysicist', published: 'Founder & Chief Geophysicist' },
    'about.team1_bio': { label: 'Team Lead 1 Bio', type: 'richtext', draft: 'Carleton University Earth Sciences graduate specializing in UAV sensor compensation algorithms and exploration geophysics.', published: 'Carleton University Earth Sciences graduate specializing in UAV sensor compensation algorithms and exploration geophysics.' },
    'about.team1_photo': { label: 'Team Lead 1 Headshot', type: 'image', draft: '/hero-bg.png', published: '/hero-bg.png', alt: 'Pablo Arzate Founder Headshot' },

    'about.team2_name': { label: 'Team Lead 2 Name', type: 'text', draft: 'Elena Rostova', published: 'Elena Rostova' },
    'about.team2_role': { label: 'Team Lead 2 Role', type: 'text', draft: 'Flight Operations & Safety Director', published: 'Flight Operations & Safety Director' },
    'about.team2_bio': { label: 'Team Lead 2 Bio', type: 'richtext', draft: 'Licensed Transport Canada advanced UAV flight commander with 1,200+ commercial flight hours across remote Canadian terrain.', published: 'Licensed Transport Canada advanced UAV flight commander with 1,200+ commercial flight hours across remote Canadian terrain.' },
    'about.team2_photo': { label: 'Team Lead 2 Headshot', type: 'image', draft: '/about-drone-field.png', published: '/about-drone-field.png', alt: 'Elena Rostova Operations Director Headshot' },

    'about.team3_name': { label: 'Team Lead 3 Name', type: 'text', draft: 'Dr. Marcus Vance', published: 'Dr. Marcus Vance' },
    'about.team3_role': { label: 'Team Lead 3 Role', type: 'text', draft: 'Sensor Systems & QC Lead', published: 'Sensor Systems & QC Lead' },
    'about.team3_bio': { label: 'Team Lead 3 Bio', type: 'richtext', draft: 'PhD in Quantum Magnetometry, specializing in atomic vapor cell stabilization and diurnal magnetic noise filtering.', published: 'PhD in Quantum Magnetometry, specializing in atomic vapor cell stabilization and diurnal magnetic noise filtering.' },
    'about.team3_photo': { label: 'Team Lead 3 Headshot', type: 'image', draft: '/about-sensor-detail.png', published: '/about-sensor-detail.png', alt: 'Dr. Marcus Vance Sensor Systems Lead Headshot' },
  },
  methods: {
    'methods.overview.desc': {
      label: 'Methods Section Summary',
      type: 'richtext',
      draft: 'We deploy custom-engineered, multi-sensor UAV payloads with active EMI motor isolation — bridging the gap between low-resolution satellite sweeps and expensive manned flight programs.',
      published: 'We deploy custom-engineered, multi-sensor UAV payloads with active EMI motor isolation — bridging the gap between low-resolution satellite sweeps and expensive manned flight programs.',
    },
    // UAV Aeromagnetics
    'methods.mag.title': {
      label: 'Aeromagnetics Method Title',
      type: 'text',
      draft: 'Sub-Nanotesla Triaxial Aeromagnetics',
      published: 'Sub-Nanotesla Triaxial Aeromagnetics',
    },
    'methods.mag.desc': {
      label: 'Aeromagnetics Description',
      type: 'richtext',
      draft: 'We mount triaxial cesium-vapor and fluxgate magnetometer payloads on custom electromagnetically isolated hexacopter frames. Active motor noise compensation enables sub-nanotesla sensitivity at low flight altitudes.',
      published: 'We mount triaxial cesium-vapor and fluxgate magnetometer payloads on custom electromagnetically isolated hexacopter frames. Active motor noise compensation enables sub-nanotesla sensitivity at low flight altitudes.',
    },
    'methods.mag.specs': {
      label: 'Aeromagnetics Sensor Specs',
      type: 'text',
      draft: 'Cesium-vapor & fluxgate sensors · <0.1 nT noise floor · 25–30m AGL terrain-following clearance',
      published: 'Cesium-vapor & fluxgate sensors · <0.1 nT noise floor · 25–30m AGL terrain-following clearance',
    },
    'methods.mag.use_cases': {
      label: 'Aeromagnetics Ideal Use Cases',
      type: 'text',
      draft: 'Base metal exploration (Ni-Cu-PGE), gold shear zone delineation, Kimberlite pipe detection, UXO clearance',
      published: 'Base metal exploration (Ni-Cu-PGE), gold shear zone delineation, Kimberlite pipe detection, UXO clearance',
    },
    'methods.mag.photo': {
      label: 'Aeromagnetics Drone Photo',
      type: 'image',
      draft: '/sector-mining.png',
      published: '/sector-mining.png',
      alt: 'UAV Aeromagnetic survey hexacopter and sensor pod',
    },

    // Forestry LiDAR
    'methods.lidar.title': {
      label: 'LiDAR Method Title',
      type: 'text',
      draft: 'Multi-Return LiDAR & Elevation Modeling',
      published: 'Multi-Return LiDAR & Elevation Modeling',
    },
    'methods.lidar.desc': {
      label: 'LiDAR Description',
      type: 'richtext',
      draft: 'High-density laser pulses penetrate dense boreal forest canopies to reveal subtle fault lines, structural geology, and precise centimeter-accurate digital elevation models.',
      published: 'High-density laser pulses penetrate dense boreal forest canopies to reveal subtle fault lines, structural geology, and precise centimeter-accurate digital elevation models.',
    },
    'methods.lidar.specs': {
      label: 'LiDAR Sensor Specs',
      type: 'text',
      draft: 'Up to 300 pts/m² · Multi-return 905nm laser · ±2.5 cm vertical elevation accuracy',
      published: 'Up to 300 pts/m² · Multi-return 905nm laser · ±2.5 cm vertical elevation accuracy',
    },
    'methods.lidar.use_cases': {
      label: 'LiDAR Ideal Use Cases',
      type: 'text',
      draft: 'Canopy height metrics, carbon biomass audits, structural geology beneath tree cover, erosion modeling',
      published: 'Canopy height metrics, carbon biomass audits, structural geology beneath tree cover, erosion modeling',
    },
    'methods.lidar.photo': {
      label: 'LiDAR Point Cloud / Aircraft Photo',
      type: 'image',
      draft: '/case-lidar.png',
      published: '/case-lidar.png',
      alt: 'LiDAR multi-return 3D point cloud bare-earth elevation model',
    },

    // Radiometrics & Thermal
    'methods.radiometrics.title': {
      label: 'Radiometrics & Thermal Title',
      type: 'text',
      draft: 'Gamma-Ray Spectrometry & Thermal IR',
      published: 'Gamma-Ray Spectrometry & Thermal IR',
    },
    'methods.radiometrics.desc': {
      label: 'Radiometrics Description',
      type: 'richtext',
      draft: 'Calibrated potassium, uranium, and thorium isotope detection paired with synchronized LWIR radiometric thermal sensors for alteration halo mapping and environmental surveys.',
      published: 'Calibrated potassium, uranium, and thorium isotope detection paired with synchronized LWIR radiometric thermal sensors for alteration halo mapping and environmental surveys.',
    },
    'methods.radiometrics.specs': {
      label: 'Radiometrics & Thermal Specs',
      type: 'text',
      draft: 'Calibrated K-U-Th isotope channels · 640x512 uncooled thermal LWIR · Radiometrically calibrated',
      published: 'Calibrated K-U-Th isotope channels · 640x512 uncooled thermal LWIR · Radiometrically calibrated',
    },
    'methods.radiometrics.use_cases': {
      label: 'Radiometrics Ideal Use Cases',
      type: 'text',
      draft: 'Potassic alteration haloes, radioactive anomaly detection, geothermal pipeline leaks, tailing dam moisture',
      published: 'Potassic alteration haloes, radioactive anomaly detection, geothermal pipeline leaks, tailing dam moisture',
    },
    'methods.radiometrics.photo': {
      label: 'Radiometrics & Thermal Sensor Photo',
      type: 'image',
      draft: '/case-uxo.png',
      published: '/case-uxo.png',
      alt: 'Gamma-ray spectrometer and radiometric thermal imaging hardware',
    },
  },
  industries: {
    // Mining
    'industries.mining.title': {
      label: 'Mining Sector Heading',
      type: 'text',
      draft: 'Mining & Critical Minerals',
      published: 'Mining & Critical Minerals',
    },
    'industries.mining.desc': {
      label: 'Mining Description',
      type: 'richtext',
      draft: 'Pinpoint nickel, lithium, copper, and gold anomalies hidden beneath glacial till and dense overburden with tightly spaced 25m drone survey grids.',
      published: 'Pinpoint nickel, lithium, copper, and gold anomalies hidden beneath glacial till and dense overburden with tightly spaced 25m drone survey grids.',
    },
    'industries.mining.minerals': {
      label: 'Target Minerals List',
      type: 'text',
      draft: 'Nickel (Ni), Copper (Cu), Lithium Pegmatites (Li), Gold (Au), REEs, Kimberlite Pipes',
      published: 'Nickel (Ni), Copper (Cu), Lithium Pegmatites (Li), Gold (Au), REEs, Kimberlite Pipes',
    },
    'industries.mining.photo': {
      label: 'Mining Sector Hero Photo',
      type: 'image',
      draft: '/sector-mining.png',
      published: '/sector-mining.png',
      alt: 'Exploration crew and UAV drone across mining tenure',
    },

    // Defense
    'industries.defense.title': {
      label: 'Defense Sector Heading',
      type: 'text',
      draft: 'Defense & Government',
      published: 'Defense & Government',
    },
    'industries.defense.desc': {
      label: 'Defense Description',
      type: 'richtext',
      draft: 'Non-invasive, autonomous unexploded ordnance (UXO) detection, target dipole inversion modeling, and safety perimeter certification.',
      published: 'Non-invasive, autonomous unexploded ordnance (UXO) detection, target dipole inversion modeling, and safety perimeter certification.',
    },
    'industries.defense.specs': {
      label: 'Defense Capabilities Specs',
      type: 'text',
      draft: 'Sub-centimeter target localization · Automated dipole modeling · Zero ground disturbance safety clearance',
      published: 'Sub-centimeter target localization · Automated dipole modeling · Zero ground disturbance safety clearance',
    },
    'industries.defense.photo': {
      label: 'Defense Sector Hero Photo',
      type: 'image',
      draft: '/sector-defense.png',
      published: '/sector-defense.png',
      alt: 'UXO remediation drone sweep in defense corridor',
    },

    // Environmental
    'industries.env.title': {
      label: 'Environmental Sector Heading',
      type: 'text',
      draft: 'Environmental & Infrastructure',
      published: 'Environmental & Infrastructure',
    },
    'industries.env.desc': {
      label: 'Environmental Description',
      type: 'richtext',
      draft: 'Canopy height modeling, peatland water table tracking, carbon biomass auditing, and watershed geomorphology profiling.',
      published: 'Canopy height modeling, peatland water table tracking, carbon biomass auditing, and watershed geomorphology profiling.',
    },
    'industries.env.metrics': {
      label: 'Environmental Metrics',
      type: 'text',
      draft: 'Boreal forest biomass estimation · Riparian buffer erosion monitoring · Hydro corridor infrastructure inspections',
      published: 'Boreal forest biomass estimation · Riparian buffer erosion monitoring · Hydro corridor infrastructure inspections',
    },
    'industries.env.photo': {
      label: 'Environmental Sector Hero Photo',
      type: 'image',
      draft: '/sector-env.png',
      published: '/sector-env.png',
      alt: 'Forestry canopy and hydrology survey flight over wetland',
    },

    // Special Collaboration
    'industries.collab.title': {
      label: 'Special Collaboration Heading',
      type: 'text',
      draft: 'Special Collaboration',
      published: 'Special Collaboration',
    },
    'industries.collab.desc': {
      label: 'Collaboration Description',
      type: 'richtext',
      draft: 'Joint initiatives with university physics departments, research councils, and sensor manufacturers to test prototype quantum and magnetic hardware.',
      published: 'Joint initiatives with university physics departments, research councils, and sensor manufacturers to test prototype quantum and magnetic hardware.',
    },
    'industries.collab.focus': {
      label: 'Research Focus & Partners',
      type: 'text',
      draft: 'Carleton University quantum sensors · Invest Ottawa test ranges · Novel EMI active shielding materials',
      published: 'Carleton University quantum sensors · Invest Ottawa test ranges · Novel EMI active shielding materials',
    },
    'industries.collab.photo': {
      label: 'Collaboration Sector Hero Photo',
      type: 'image',
      draft: '/sector-collab.png',
      published: '/sector-collab.png',
      alt: 'Academic collaboration testing quantum magnetometer payload',
    },
  },
  hardware: {
    'hardware.drone.title': {
      label: 'Aircraft Section Title',
      type: 'text',
      draft: '3XMAG-X6 Survey Drone',
      published: '3XMAG-X6 Survey Drone',
    },
    'hardware.drone.model_name': {
      label: 'Flagship Drone Model',
      type: 'text',
      draft: '3XMAG-X6 HEAVY HEXACOPTER',
      published: '3XMAG-X6 HEAVY HEXACOPTER',
    },
    'hardware.drone.description': {
      label: 'Aircraft Overview Summary',
      type: 'richtext',
      draft: 'Interactive hardware inspector — custom composite hexacopter with active 3-axis decoupled magnetometer boom, sub-meter terrain-following radar, and encrypted dual telemetry stream.',
      published: 'Interactive hardware inspector — custom composite hexacopter with active 3-axis decoupled magnetometer boom, sub-meter terrain-following radar, and encrypted dual telemetry stream.',
    },
    'hardware.drone.wingspan': {
      label: 'Rotor Diameter / Wingspan',
      type: 'text',
      draft: '1,650 mm (Carbon Composite)',
      published: '1,650 mm (Carbon Composite)',
    },
    'hardware.drone.endurance': {
      label: 'Operational Endurance',
      type: 'text',
      draft: '55 Minutes (Dual Solid-State LiPo)',
      published: '55 Minutes (Dual Solid-State LiPo)',
    },
    'hardware.drone.payload_capacity': {
      label: 'Max Sensor Payload',
      type: 'text',
      draft: '8.5 kg Active Isolated Payload',
      published: '8.5 kg Active Isolated Payload',
    },
    'hardware.drone.noise_compensation': {
      label: 'Active Noise Compensation',
      type: 'text',
      draft: 'Real-time 16-channel motor flux compensation (<0.1 nT noise floor)',
      published: 'Real-time 16-channel motor flux compensation (<0.1 nT noise floor)',
    },
    'hardware.drone.flight_speed': {
      label: 'Nominal Survey Velocity',
      type: 'text',
      draft: '10–14 m/s (Sub-meter AGL terrain hugging)',
      published: '10–14 m/s (Sub-meter AGL terrain hugging)',
    },
    // Hardware Photos
    'hardware.drone.photo_main': {
      label: 'Aircraft Front-Quarter Photo',
      type: 'image',
      draft: '/hero-bg.png',
      published: '/hero-bg.png',
      alt: '3XMAG-X6 survey hexacopter front quarter perspective',
    },
    'hardware.drone.photo_sensor': {
      label: 'Sensor Array Boom Closeup Photo',
      type: 'image',
      draft: '/about-sensor-detail.png',
      published: '/about-sensor-detail.png',
      alt: 'Active magnetometer sensor pod and gimbal detail',
    },
    'hardware.drone.photo_propulsion': {
      label: 'Propulsion & Battery Closeup Photo',
      type: 'image',
      draft: '/about-drone-field.png',
      published: '/about-drone-field.png',
      alt: 'High-thrust brushless propulsion assembly and battery tray',
    },
  },
  cases: {
    // Case 1
    'cases.cs1.title': { label: 'Case 1 Title', type: 'text', draft: 'Mer Bleue Ordnance Mapping', published: 'Mer Bleue Ordnance Mapping' },
    'cases.cs1.client': { label: 'Case 1 Client', type: 'text', draft: 'Department of National Defence', published: 'Department of National Defence' },
    'cases.cs1.tag': { label: 'Case 1 Tag', type: 'text', draft: 'Defense & Remediation', published: 'Defense & Remediation' },
    'cases.cs1.desc': { label: 'Case 1 Summary', type: 'richtext', draft: 'Triaxial magnetometer array scanning Ottawa wetlands to map legacy ordnance anomalies with centimeter-level positional accuracy.', published: 'Triaxial magnetometer array scanning Ottawa wetlands to map legacy ordnance anomalies with centimeter-level positional accuracy.' },
    'cases.cs1.results': { label: 'Case 1 Results & Outcomes', type: 'text', draft: 'Cataloged 47 distinct subsurface anomalies; verified 100% of outer safety boundaries with zero environmental footprint.', published: 'Cataloged 47 distinct subsurface anomalies; verified 100% of outer safety boundaries with zero environmental footprint.' },
    'cases.cs1.photo_cover': { label: 'Case 1 Cover Photo', type: 'image', draft: '/case-uxo.png', published: '/case-uxo.png', alt: 'Mer Bleue Ordnance Mapping field operation' },
    'cases.cs1.photo_heatmap': { label: 'Case 1 Magnetics Heatmap', type: 'image', draft: '/sector-defense.png', published: '/sector-defense.png', alt: 'Before and after magnetic anomaly grid' },

    // Case 2
    'cases.cs2.title': { label: 'Case 2 Title', type: 'text', draft: 'Ottawa Biomass & Volume Audit', published: 'Ottawa Biomass & Volume Audit' },
    'cases.cs2.client': { label: 'Case 2 Client', type: 'text', draft: 'Eastern Ontario Forestry Council', published: 'Eastern Ontario Forestry Council' },
    'cases.cs2.tag': { label: 'Case 2 Tag', type: 'text', draft: 'Environmental Analytics', published: 'Environmental Analytics' },
    'cases.cs2.desc': { label: 'Case 2 Summary', type: 'richtext', draft: 'Multi-return LiDAR arrays deployed over commercial forestry grids to map vertical canopy metrics and biomass indices.', published: 'Multi-return LiDAR arrays deployed over commercial forestry grids to map vertical canopy metrics and biomass indices.' },
    'cases.cs2.results': { label: 'Case 2 Results & Outcomes', type: 'text', draft: 'Delivered 10cm bare-earth DEM beneath 95% canopy; estimated stand volume to within 3.5% ground truth calibration.', published: 'Delivered 10cm bare-earth DEM beneath 95% canopy; estimated stand volume to within 3.5% ground truth calibration.' },
    'cases.cs2.photo_cover': { label: 'Case 2 Cover Photo', type: 'image', draft: '/case-lidar.png', published: '/case-lidar.png', alt: 'Ottawa Biomass & Volume LiDAR survey' },
    'cases.cs2.photo_heatmap': { label: 'Case 2 Elevation Heatmap', type: 'image', draft: '/sector-env.png', published: '/sector-env.png', alt: 'LiDAR elevation contour profile' },

    // Case 3
    'cases.cs3.title': { label: 'Case 3 Title', type: 'text', draft: 'Sudbury Nickel Deposit Delineation', published: 'Sudbury Nickel Deposit Delineation' },
    'cases.cs3.client': { label: 'Case 3 Client', type: 'text', draft: 'Northern Shield Resources', published: 'Northern Shield Resources' },
    'cases.cs3.tag': { label: 'Case 3 Tag', type: 'text', draft: 'Mineral Exploration', published: 'Mineral Exploration' },
    'cases.cs3.desc': { label: 'Case 3 Summary', type: 'richtext', draft: 'High-density low-altitude aeromagnetic survey flown at 25m AGL across dense Abitibi boreal overburden.', published: 'High-density low-altitude aeromagnetic survey flown at 25m AGL across dense Abitibi boreal overburden.' },
    'cases.cs3.results': { label: 'Case 3 Results & Outcomes', type: 'text', draft: 'Identified 2 previously hidden drill-ready sulphide target zones under 40m till cover.', published: 'Identified 2 previously hidden drill-ready sulphide target zones under 40m till cover.' },
    'cases.cs3.photo_cover': { label: 'Case 3 Cover Photo', type: 'image', draft: '/sector-mining.png', published: '/sector-mining.png', alt: 'Sudbury nickel deposit aeromag survey' },
    'cases.cs3.photo_heatmap': { label: 'Case 3 Magnetic Grid Heatmap', type: 'image', draft: '/about-drone-field.png', published: '/about-drone-field.png', alt: 'Total magnetic intensity residual map' },
  },
  map: {
    'map.headline': {
      label: 'Map Section Heading',
      type: 'text',
      draft: 'Survey Operations Map',
      published: 'Survey Operations Map',
    },
    'map.subhead': {
      label: 'Map Section Subtitle',
      type: 'richtext',
      draft: 'Explore field deployments across Canada and North America. Click any pin to view project details.',
      published: 'Explore field deployments across Canada and North America. Click any pin to view project details.',
    },
    'map.disclaimer': {
      label: 'Map Coordinate & Privacy Disclaimer',
      type: 'text',
      draft: 'Coordinates shown are generalized to protect confidential exploration tenures and defense perimeters.',
      published: 'Coordinates shown are generalized to protect confidential exploration tenures and defense perimeters.',
    },
    'map.legend_mining': { label: 'Legend: Mining', type: 'text', draft: 'Mining & Critical Minerals', published: 'Mining & Critical Minerals' },
    'map.legend_defense': { label: 'Legend: Defense', type: 'text', draft: 'Defense & Government', published: 'Defense & Government' },
    'map.legend_env': { label: 'Legend: Environmental', type: 'text', draft: 'Environmental & Infrastructure', published: 'Environmental & Infrastructure' },
    'map.legend_collab': { label: 'Legend: Collaboration', type: 'text', draft: 'Special Collaboration', published: 'Special Collaboration' },
    'map.reference_photo': {
      label: 'Operations Footprint Reference Photo',
      type: 'image',
      draft: '/case-uxo.png',
      published: '/case-uxo.png',
      alt: 'Operations spatial flight boundary footprint sample',
    },
  },
  wizard: {
    'wizard.header_title': {
      label: 'Intake Headline',
      type: 'text',
      draft: 'Ready to launch your aerial survey operation?',
      published: 'Ready to launch your aerial survey operation?',
    },
    'wizard.subtitle': {
      label: 'Intake Subtitle',
      type: 'richtext',
      draft: 'Configure your project requirements and receive preliminary mission scoping from our geophysics engineering team within 24 hours.',
      published: 'Configure your project requirements and receive preliminary mission scoping from our geophysics engineering team within 24 hours.',
    },
    'wizard.step1_title': {
      label: 'Step 1 Name',
      type: 'text',
      draft: 'Contact Information & Role',
      published: 'Contact Information & Role',
    },
    'wizard.step2_title': {
      label: 'Step 2 Name',
      type: 'text',
      draft: 'Organization & Claim Tenures',
      published: 'Organization & Claim Tenures',
    },
    'wizard.step3_title': {
      label: 'Step 3 Name',
      type: 'text',
      draft: 'Project Scope & Survey Size',
      published: 'Project Scope & Survey Size',
    },
    'wizard.step4_title': {
      label: 'Step 4 Name',
      type: 'text',
      draft: 'Services & Spatial File Upload',
      published: 'Services & Spatial File Upload',
    },
    'wizard.success_message': {
      label: 'Submission Success Text',
      type: 'richtext',
      draft: 'Thank you! Your survey request has been routed to our geophysics engineering desk. A mission specialist will evaluate your coordinates and dispatch an initial flight plan within 24 hours.',
      published: 'Thank you! Your survey request has been routed to our geophysics engineering desk. A mission specialist will evaluate your coordinates and dispatch an initial flight plan within 24 hours.',
    },
    'wizard.banner_photo': {
      label: 'Consultation Wizard Banner Photo',
      type: 'image',
      draft: '/hero-bg.png',
      published: '/hero-bg.png',
      alt: 'Consultation intake mission planning banner',
    },
  },
  footer: {
    'footer.brand': {
      label: 'Footer Brand Name',
      type: 'text',
      draft: '3XMAG Technologies Inc.',
      published: '3XMAG Technologies Inc.',
    },
    'footer.address': {
      label: 'Ottawa Headquarters Address',
      type: 'text',
      draft: 'Ottawa, Ontario, Canada · Carleton Technology & Innovation Hub',
      published: 'Ottawa, Ontario, Canada · Carleton Technology & Innovation Hub',
    },
    'footer.email': {
      label: 'Primary Contact Email',
      type: 'text',
      draft: 'contact@3xmag.ca',
      published: 'contact@3xmag.ca',
    },
    'footer.phone': {
      label: 'Direct Phone Line',
      type: 'text',
      draft: '+1 (613) 555-0199',
      published: '+1 (613) 555-0199',
    },
    'footer.copyright': {
      label: 'Copyright Line',
      type: 'text',
      draft: '© 2026 3XMAG Technologies Inc. All rights reserved.',
      published: '© 2026 3XMAG Technologies Inc. All rights reserved.',
    },
    'footer.compliance': {
      label: 'Regulatory Notice',
      type: 'text',
      draft: 'Transport Canada Compliant UAV Operations · SFOC Compliant Airspace Clearances',
      published: 'Transport Canada Compliant UAV Operations · SFOC Compliant Airspace Clearances',
    },
    'footer.secondary_logo': {
      label: 'Footer Secondary Logo',
      type: 'image',
      draft: '/3xmag-logo.png',
      published: '/3xmag-logo.png',
      alt: '3XMAG Secondary Logo Mark',
    },
    'footer.cert_badge': {
      label: 'Partner & Certification Badge',
      type: 'image',
      draft: '/case-uxo.png',
      published: '/case-uxo.png',
      alt: 'Transport Canada UAV Compliant Certification Seal',
    },
  }
};

export const INITIAL_CASE_STUDIES = [
  {
    id: 'cs1',
    title: 'Mer Bleue Ordnance Mapping',
    client: 'Department of National Defence',
    tag: 'Defense & Remediation',
    summary: 'Triaxial magnetometer array scanning Ottawa wetlands to map legacy ordnance anomalies with centimeter-level positional accuracy.',
    results: 'Cataloged 47 distinct subsurface anomalies; verified 100% of outer safety boundaries with zero environmental footprint.',
    image: '/case-uxo.png',
    published: true,
  },
  {
    id: 'cs2',
    title: 'Ottawa Biomass & Volume Audit',
    client: 'Eastern Ontario Forestry Council',
    tag: 'Environmental Analytics',
    summary: 'Multi-return LiDAR arrays deployed over commercial forestry grids to map vertical canopy metrics and biomass indices.',
    results: 'Delivered 10cm bare-earth DEM beneath 95% canopy; estimated stand volume to within 3.5% ground truth calibration.',
    image: '/case-lidar.png',
    published: true,
  },
  {
    id: 'cs3',
    title: 'Sudbury Nickel Deposit Delineation',
    client: 'Northern Shield Resources',
    tag: 'Mineral Exploration',
    summary: 'High-density low-altitude aeromagnetic survey flown at 25m AGL across dense Abitibi boreal overburden.',
    results: 'Identified 2 previously hidden drill-ready sulphide target zones under 40m till cover.',
    image: '/sector-mining.png',
    published: false,
  }
];

export const INITIAL_SEO = {
  home: {
    page: 'Home Page',
    title: '3XMAG | UAV Geophysical Surveying & Remote Sensing',
    description: 'High-resolution UAV geophysical surveying and remote sensing for mining, defense, environmental monitoring, and infrastructure in Canada.',
  },
  about: {
    page: 'About Us',
    title: 'About 3XMAG | UAV Survey Technology & Team',
    description: 'Learn about 3XMAG Technologies Inc., our high-resolution aerial sensing mission, engineering principles, and research partnerships.',
  },
  methods: {
    page: 'Methods & Capabilities',
    title: 'UAV Survey Methods & Sub-Nanotesla Magnetics | 3XMAG',
    description: 'Explore 3XMAG UAV aeromagnetics, LiDAR terrain profiling, multispectral imagery, and thermal remote sensing capabilities.',
  }
};

export function PortalMockStateProvider({ children }) {
  // Data states
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [siteContent, setSiteContent] = useState(() => {
    try {
      const saved = localStorage.getItem('3xmag_site_content_drafts');
      if (saved) {
        const parsed = JSON.parse(saved);
        const merged = JSON.parse(JSON.stringify(INITIAL_SITE_CONTENT));
        Object.keys(parsed).forEach(sec => {
          if (!merged[sec]) merged[sec] = {};
          Object.keys(parsed[sec] || {}).forEach(k => {
            if (merged[sec][k]) {
              if (parsed[sec][k]?.draft !== undefined) merged[sec][k].draft = parsed[sec][k].draft;
              if (parsed[sec][k]?.published !== undefined) merged[sec][k].published = parsed[sec][k].published;
              if (parsed[sec][k]?.alt !== undefined) merged[sec][k].alt = parsed[sec][k].alt;
            } else {
              merged[sec][k] = parsed[sec][k];
            }
          });
        });
        return merged;
      }
    } catch (e) {
      console.warn('Failed to load saved site content:', e);
    }
    return JSON.parse(JSON.stringify(INITIAL_SITE_CONTENT));
  });
  const [caseStudies, setCaseStudies] = useState(INITIAL_CASE_STUDIES);
  const [seoSettings, setSeoSettings] = useState(INITIAL_SEO);


  // ── Real-Time Sync with Supabase on Mount & Channel Listener ─────────────────
  useEffect(() => {
    let active = true;

    // Load Projects
    fetchProjectsFromSupabase().then(dbProjects => {
      if (active && dbProjects && dbProjects.length > 0) {
        setProjects(dbProjects);
      }
    });

    // Load Site Content
    fetchSiteContentFromSupabase().then(dbContent => {
      if (active && dbContent && Object.keys(dbContent).length > 0) {
        setSiteContent(prev => ({ ...prev, ...dbContent }));
      }
    });

    // Subscribe to Supabase Postgres Realtime Changes
    if (isSupabaseConfigured && supabase) {
      const channel = supabase.channel('3xmag-realtime-portal')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => {
          fetchProjectsFromSupabase().then(res => { if (res) setProjects(res); });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'site_content' }, () => {
          fetchSiteContentFromSupabase().then(res => { if (res) setSiteContent(prev => ({ ...prev, ...res })); });
        })
        .subscribe();

      return () => {
        active = false;
        supabase.removeChannel(channel);
      };
    }

    return () => { active = false; };
  }, []);

  // Project Actions
  const saveProject = (projectData) => {
    if (projectData.id && projects.some(p => p.id === projectData.id)) {
      setProjects(prev => prev.map(p => p.id === projectData.id ? { ...p, ...projectData } : p));
      saveProjectInSupabase(projectData);
    } else {
      const newId = projectData.id || 'p_' + Date.now();
      const created = { ...projectData, id: newId };
      setProjects(prev => [created, ...prev]);
      saveProjectInSupabase(created);
    }
  };

  const deleteProject = (id) => {
    const p = projects.find(x => x.id === id);
    setProjects(prev => prev.filter(x => x.id !== id));
    deleteProjectFromSupabase(id);
  };

  const toggleProjectMapVisibility = (id) => {
    setProjects(prev => prev.map(p => {
      if (p.id === id) {
        const nextState = !p.show_on_map;
        toggleMapDisplayInSupabase(id, nextState);
        return { ...p, show_on_map: nextState };
      }
      return p;
    }));
  };

  const updateProjectPinColor = (id, color) => {
    setProjects(prev => prev.map(p => {
      if (p.id === id) {
        return { ...p, pin_color: color };
      }
      return p;
    }));
  };

  const updateProjectCoords = (id, lat, lng) => {
    setProjects(prev => prev.map(p => {
      if (p.id === id) {
        return { ...p, lat, lng };
      }
      return p;
    }));
  };

  // Content Actions
  const updateContentDraft = (section, key, draftVal, altVal) => {
    setSiteContent(prev => {
      const existing = prev[section]?.[key] || {
        label: key,
        draft: '',
        published: '',
      };
      const next = {
        ...prev,
        [section]: {
          ...(prev[section] || {}),
          [key]: {
            ...existing,
            draft: draftVal !== undefined ? draftVal : existing.draft,
            ...(altVal !== undefined ? { alt: altVal } : (existing.alt !== undefined ? { alt: existing.alt } : {}))
          }
        }
      };
      try {
        localStorage.setItem('3xmag_site_content_drafts', JSON.stringify(next));
      } catch (e) {}
      return next;
    });
  };

  const publishAllContent = () => {
    // 1. Identify all modified keys across all sections before state mutation
    const modifiedKeys = [];
    const nextContent = JSON.parse(JSON.stringify(siteContent));

    Object.keys(nextContent).forEach(sec => {
      const sectionObj = nextContent[sec] || {};
      Object.keys(sectionObj).forEach(k => {
        const item = sectionObj[k];
        if (item && item.draft !== item.published) {
          modifiedKeys.push(k);
          item.published = item.draft;
        }
      });
    });

    const count = modifiedKeys.length;

    // 2. Commit updated published content
    setSiteContent(nextContent);

    // 3. Persist to localStorage
    try {
      localStorage.setItem('3xmag_site_content_published', JSON.stringify(nextContent));
      localStorage.setItem('3xmag_site_content_drafts', JSON.stringify(nextContent));
    } catch (e) {
      console.warn('LocalStorage save error:', e);
    }

    // 4. Sync published content to Supabase
    publishContentToSupabase(nextContent);

    // 5. Record audit log with the actual revision count (> 0) and modified keys
    if (count > 0) {
      const summaryKeys = modifiedKeys.length <= 3 
        ? modifiedKeys.join(', ') 
        : `${modifiedKeys.slice(0, 3).join(', ')} +${modifiedKeys.length - 3} more`;
    } else {
    }

    return count;
  };

  const restoreContentVersion = (section, key, val) => {
    updateContentDraft(section, key, val);
  };

  // Case Studies
  const saveCaseStudy = (study) => {
    if (study.id && caseStudies.some(c => c.id === study.id)) {
      setCaseStudies(prev => prev.map(c => c.id === study.id ? study : c));
    } else {
      const newStudy = { ...study, id: 'cs_' + Date.now() };
      setCaseStudies(prev => [newStudy, ...prev]);
    }
  };

  // SEO
  const updateSeo = (pageKey, title, description) => {
    setSeoSettings(prev => ({
      ...prev,
      [pageKey]: { ...prev[pageKey], title, description }
    }));
  };

  return (
    <PortalMockStateContext.Provider value={{
      projects,
      siteContent,
      caseStudies,
      seoSettings,
      // Actions
      saveProject,
      deleteProject,
      toggleProjectMapVisibility,
      updateProjectPinColor,
      updateProjectCoords,
      updateContentDraft,
      publishAllContent,
      restoreContentVersion,
      saveCaseStudy,
      updateSeo,
    }}>
      {children}
    </PortalMockStateContext.Provider>
  );
}

export function usePortalMockState() {
  const context = useContext(PortalMockStateContext);
  if (!context) {
    throw new Error('usePortalMockState must be used within PortalMockStateProvider');
  }
  return context;
}

