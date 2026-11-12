import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  fetchInquiriesFromSupabase,
  updateInquiryStatusInSupabase,
  addInquiryNoteInSupabase,
  fetchProjectsFromSupabase,
  saveProjectInSupabase,
  toggleMapDisplayInSupabase,
  deleteProjectFromSupabase,
  fetchClientsFromSupabase,
  toggleClientStatusInSupabase,
  saveClientInSupabase,
  deleteClientFromSupabase,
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
    client_ids: ['c1'],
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
    client_ids: ['c2'],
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
    client_ids: ['c3'],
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
    client_ids: ['c1'],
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
    client_ids: [],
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
    client_ids: [],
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
    client_ids: [],
  }
];

export const INITIAL_INQUIRIES = [
  {
    id: 'INQ-2026-001',
    name: 'Dr. Sarah Chen',
    organization: 'Aurora Critical Minerals Inc.',
    email: 's.chen@auroraminerals.ca',
    phone: '+1 (705) 555-0144',
    preferredContact: 'Email',
    website: 'https://auroraminerals.ca',
    industry: 'Mining & Critical Minerals',
    projectType: 'High-resolution aeromagnetic survey over glacial overburden',
    location: 'Val-d\'Or, QC',
    lat: 48.10,
    lng: -77.78,
    surveySize: '350 Line-km (approx. 17.5 sq km)',
    timeline: '1-3 Months',
    budget: '$50,000 – $100,000',
    services: ['UAV Aeromagnetics', 'Geological Analytics'],
    file: 'boundary_val_dor.kmz',
    fileSize: '4.2 MB',
    existingDatasets: 'Historical 1980s regional airborne magnetic grid available in Geosoft .grd format.',
    comments: 'Targeting prospective copper-nickel shear zones under 15-25m overburden. Need low-altitude drone clearance and high line density.',
    assignee: 'Pablo Arzate',
    status: 'New',
    submissionDate: '2026-04-12T14:32:00Z',
    notes: [
      { id: 'n1', author: 'Pablo Arzate', role: 'Project Manager', date: '2026-04-12 16:10', text: 'Initial intake complete. Coordinates overlap with Abitibi Greenstone region.' },
      { id: 'n2', author: 'Pablo Arzate', role: 'Project Manager', date: '2026-04-13 09:30', text: 'Sent scoping request for base station locations.' }
    ]
  },
  {
    id: 'INQ-2026-002',
    name: 'Markus Tremblay',
    organization: 'Laurentian Forestry Cooperative',
    email: 'm.tremblay@laurentianforest.org',
    phone: '+1 (613) 555-0198',
    preferredContact: 'Video Call',
    website: 'https://laurentianforest.org',
    industry: 'Environmental & Infrastructure',
    projectType: 'LiDAR canopy penetration & biomass estimation',
    location: 'Algonquin Park, ON',
    lat: 45.84,
    lng: -78.38,
    surveySize: '520 Line-km (approx. 26 sq km)',
    timeline: '3-6 Months',
    budget: '$25,000 – $50,000',
    services: ['Forestry LiDAR', 'Environmental Monitoring'],
    file: 'forest_stands_grid.kml',
    fileSize: '1.8 MB',
    existingDatasets: 'Historical satellite multi-spectral NDVI imagery from 2024.',
    comments: 'Requires 8+ returns/m² point density to accurately delineate deciduous understory beneath dense coniferous canopy.',
    assignee: 'Elena Rostova',
    status: 'In Review',
    submissionDate: '2026-04-10T11:20:00Z',
    notes: [
      { id: 'n3', author: 'Elena Rostova', role: 'Lead Geophysicist', date: '2026-04-11 13:45', text: 'Multi-return system will achieve ~94% canopy strip here. Stand map looks straightforward.' }
    ]
  },
  {
    id: 'INQ-2026-003',
    name: 'Major David Wright',
    organization: 'Canadian Defense Engineering Ltd.',
    email: 'd.wright@defense-eng.ca',
    phone: '+1 (613) 555-0812',
    preferredContact: 'Phone',
    website: 'https://defense-eng.ca',
    industry: 'Defense / Military / Government',
    projectType: 'UXO magnetic dipole anomaly detection sweep',
    location: 'Kingston Range, ON',
    lat: 44.23,
    lng: -76.49,
    surveySize: '180 Line-km (approx. 9 sq km)',
    timeline: 'Immediate (Within 1 Month)',
    budget: '$100,000+',
    services: ['UAV Aeromagnetics', 'Anomaly Detection'],
    file: 'impact_zone_perimeter.kmz',
    fileSize: '3.1 MB',
    existingDatasets: 'Military grid boundary demarcation and legacy 1970 ordnance burial coordinates.',
    comments: 'Strict flight corridor authorization required. High sensitivity sensor calibration needed for small ferrometallic dipole detection.',
    assignee: 'Dr. Marcus Vance',
    status: 'Quoted',
    submissionDate: '2026-04-05T09:15:00Z',
    notes: [
      { id: 'n4', author: 'Pablo Arzate', role: 'Project Manager', date: '2026-04-06 10:00', text: 'Quote sent for triaxial array with 50m line spacing.' }
    ]
  },
  {
    id: 'INQ-2026-004',
    name: 'Claire Beauchamp',
    organization: 'Hydro-Québec Research Labs',
    email: 'c.beauchamp@hydro.qc.ca',
    phone: '+1 (514) 555-0433',
    preferredContact: 'Email',
    website: 'https://hydroquebec.com',
    industry: 'Special Collaboration Cases',
    projectType: 'Substation electromagnetic field mapping & thermal leakage',
    location: 'Gatineau, QC',
    lat: 45.47,
    lng: -75.70,
    surveySize: '95 Line-km (approx. 4.8 sq km)',
    timeline: '6-12 Months',
    budget: '$50,000 – $100,000',
    services: ['Radiometrics & Thermal', 'Academic Collaborations'],
    file: 'substation_grid.geojson',
    fileSize: '850 KB',
    existingDatasets: 'High-voltage corridor GIS centerline vectors and structural CAD models.',
    comments: 'Collaborative initiative between university robotics lab and utility engineers. EM baseline calibration required.',
    assignee: 'Pablo Arzate',
    status: 'Won',
    submissionDate: '2026-03-28T16:00:00Z',
    notes: [
      { id: 'n5', author: 'Pablo Arzate', role: 'Project Manager', date: '2026-04-02 11:00', text: 'Contract signed. Converted to project setup.' }
    ]
  },
  {
    id: 'INQ-2026-005',
    name: 'Robert Langford',
    organization: 'Northern Shield Explorations',
    email: 'rlangford@northshield.com',
    phone: '+1 (807) 555-0321',
    preferredContact: 'Phone',
    website: 'https://northshield.com',
    industry: 'Mining & Critical Minerals',
    projectType: 'Regional airborne magnetic survey',
    location: 'Red Lake, ON',
    lat: 51.02,
    lng: -93.83,
    surveySize: '120 Line-km (approx. 6 sq km)',
    timeline: 'Flexible / Scoping',
    budget: 'Under $25,000',
    services: ['UAV Aeromagnetics'],
    file: null,
    fileSize: null,
    existingDatasets: null,
    comments: 'Preliminary scouting to determine if claim blocks warrant deeper drilling before annual assessment report deadline.',
    assignee: 'Claire Beauchamp',
    status: 'Lost',
    submissionDate: '2026-03-15T10:00:00Z',
    notes: [
      { id: 'n6', author: 'Pablo Arzate', role: 'Project Manager', date: '2026-03-20 14:00', text: 'Budget constraint too tight for distance to mobilization site.' }
    ]
  }
];

export const INITIAL_CLIENT_FILES = [
  {
    id: 'f1',
    projectId: 'p1',
    name: '3XMAG_Sudbury_Raw_Aeromag_L1-L45.dat',
    category: 'raw_data',
    categoryLabel: 'Raw Survey Data',
    version: 'v1.0',
    size: '142.8 MB',
    format: 'DAT',
    date: '2026-04-05',
    isReady: true,
  },
  {
    id: 'f2',
    projectId: 'p1',
    name: 'Sudbury_Total_Magnetic_Intensity_Grid.grd',
    category: 'processed_grids',
    categoryLabel: 'Processed Grids & Magnetics',
    version: 'v2.1',
    size: '34.2 MB',
    format: 'GRD',
    date: '2026-04-18',
    isReady: true,
  },
  {
    id: 'f3',
    projectId: 'p1',
    name: 'Sudbury_Target_Anomalies_Residual.csv',
    category: 'processed_grids',
    categoryLabel: 'Processed Grids & Magnetics',
    version: 'v2.0',
    size: '1.4 MB',
    format: 'CSV',
    date: '2026-04-18',
    isReady: true,
  },
  {
    id: 'f4',
    projectId: 'p1',
    name: 'Flight_Lines_Planned_vs_Actual.kmz',
    category: 'kmz_kml',
    categoryLabel: 'KMZ / KML Boundaries & Flight Lines',
    version: 'v1.2',
    size: '8.6 MB',
    format: 'KMZ',
    date: '2026-04-06',
    isReady: true,
  },
  {
    id: 'f5',
    projectId: 'p1',
    name: '3XMAG_Sudbury_Interim_Technical_Report.pdf',
    category: 'reports',
    categoryLabel: 'Survey Reports & Technical Summaries',
    version: 'v1.0',
    size: '12.4 MB',
    format: 'PDF',
    date: '2026-04-20',
    isReady: true,
  },
  {
    id: 'f6',
    projectId: 'p1',
    name: 'Orthomosaic_Terrain_Composite_10cm.tif',
    category: 'imagery',
    categoryLabel: 'Imagery & Visuals',
    version: 'v1.0',
    size: '310.5 MB',
    format: 'TIFF',
    date: '2026-04-15',
    isReady: false, // Processing
  },
  {
    id: 'f7',
    projectId: 'p2',
    name: 'Mer_Bleue_UXO_Dipole_Catalog.pdf',
    category: 'reports',
    categoryLabel: 'Survey Reports & Technical Summaries',
    version: 'v2.0',
    size: '18.2 MB',
    format: 'PDF',
    date: '2026-04-12',
    isReady: true,
  },
  {
    id: 'f8',
    projectId: 'p1',
    name: 'Sudbury_North_Claim_Access_Permit_2026.pdf',
    category: 'client_inputs',
    categoryLabel: 'Land Access & Mineral Rights Permit',
    version: 'v1.0',
    size: '2.4 MB',
    format: 'PDF',
    date: '2026-04-10',
    isReady: true,
    notes: 'Approved Ontario MNDM exploration permit and surface rights agreement.',
    uploadedBy: 'Client (Dr. Sarah Chen)',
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

export const INITIAL_AUDIT_LOGS = [
  {
    id: 101,
    actor: 'pablo@3xmag.ca (Super Admin)',
    action: 'UPDATE',
    section: 'Inquiries',
    recordId: 'INQ-2026-003',
    diff: "status: 'In Review' → 'Quoted'",
    timestamp: '2026-04-18 10:14:22',
  },
  {
    id: 102,
    actor: 'pablo@3xmag.ca (Super Admin)',
    action: 'UPDATE',
    section: 'Projects',
    recordId: 'p1',
    diff: "stage: 'data_collection' → 'processing'",
    timestamp: '2026-04-17 15:30:10',
  },
  {
    id: 103,
    actor: 'editor@3xmag.ca (Editor)',
    action: 'PUBLISH',
    section: 'Website Content',
    recordId: 'home.hero.title',
    diff: 'Published new hero headline draft to live site',
    timestamp: '2026-04-16 09:22:45',
  },
  {
    id: 104,
    actor: 'pablo@3xmag.ca (Super Admin)',
    action: 'CREATE',
    section: 'Projects',
    recordId: 'p5',
    diff: "Created project 'Timmins Gold Target Survey'",
    timestamp: '2026-04-15 14:05:00',
  }
];

export const INITIAL_CLIENTS = [
  {
    id: 'c1',
    name: 'Dr. Sarah Chen',
    email: 's.chen@auroraminerals.ca',
    phone: '+1 (705) 555-0144',
    jobTitle: 'VP Exploration & Resource Geology',
    organization: 'Aurora Critical Minerals Inc.',
    sector: 'Mining & Critical Minerals',
    address: '144 Exploration Way, Suite 400, Sudbury, ON P3E 2C6',
    assignedProjectIds: ['p1', 'p4'],
    status: 'active', // 'active' | 'disabled'
    lastLogin: '2026-04-18 09:40',
  },
  {
    id: 'c2',
    name: 'Major David Wright',
    email: 'd.wright@defense-eng.ca',
    phone: '+1 (613) 555-0812',
    jobTitle: 'Senior UXO Safety Coordinator',
    organization: 'Canadian Defense Engineering Ltd.',
    sector: 'Defense & Government',
    address: '88 Enterprise Blvd, Building C, Ottawa, ON K1A 0K2',
    assignedProjectIds: ['p2'],
    status: 'active',
    lastLogin: '2026-04-15 14:10',
  },
  {
    id: 'c3',
    name: 'Markus Tremblay',
    email: 'm.tremblay@laurentianforest.org',
    phone: '+1 (613) 555-0198',
    jobTitle: 'Chief Forestry Analyst & GIS Director',
    organization: 'Laurentian Forestry Cooperative',
    sector: 'Environmental & Forestry',
    address: '320 Timberline Road, Whitney, ON K0J 2M0',
    assignedProjectIds: ['p3'],
    status: 'active',
    lastLogin: '2026-04-12 11:25',
  }
];

export const INITIAL_ADMIN_USERS = [
  {
    id: 'u1',
    name: 'Pablo Arzate',
    email: 'pablo@3xmag.ca',
    role: 'super_admin',
    active: true,
    lastLogin: '2026-04-18 10:30',
  },
  {
    id: 'u2',
    name: 'Marcus Vance',
    email: 'pm@3xmag.ca',
    role: 'project_manager',
    active: true,
    lastLogin: '2026-04-17 16:15',
  },
  {
    id: 'u3',
    name: 'Claire Beauchamp',
    email: 'editor@3xmag.ca',
    role: 'editor',
    active: true,
    lastLogin: '2026-04-16 11:20',
  }
];

export function PortalMockStateProvider({ children }) {
  // Current active role for testing UI switcher: 'super_admin' | 'project_manager' | 'editor'
  const [activeAdminRole, setActiveAdminRole] = useState('super_admin');
  
  // Data states
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [inquiries, setInquiries] = useState(INITIAL_INQUIRIES);
  const [clients, setClients] = useState(INITIAL_CLIENTS);
  const [clientFiles, setClientFiles] = useState(INITIAL_CLIENT_FILES);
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
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [adminUsers, setAdminUsers] = useState(INITIAL_ADMIN_USERS);

  // Client Portal State
  const [activeClientId, setActiveClientId] = useState('c1');
  const [activeClientProjectId, setActiveClientProjectId] = useState('p1');
  const [isClientLoggedIn, setIsClientLoggedIn] = useState(false);

  // ── Real-Time Sync with Supabase on Mount & Channel Listener ─────────────────
  useEffect(() => {
    let active = true;

    // Load Inquiries
    fetchInquiriesFromSupabase().then(dbInquiries => {
      if (active && dbInquiries && dbInquiries.length > 0) {
        setInquiries(dbInquiries);
      }
    });

    // Load Projects
    fetchProjectsFromSupabase().then(dbProjects => {
      if (active && dbProjects && dbProjects.length > 0) {
        setProjects(dbProjects);
      }
    });

    // Load Clients
    fetchClientsFromSupabase().then(dbClients => {
      if (active && dbClients && dbClients.length > 0) {
        setClients(dbClients);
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
        .on('postgres_changes', { event: '*', schema: 'public', table: 'inquiries' }, () => {
          fetchInquiriesFromSupabase().then(res => { if (res) setInquiries(res); });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, () => {
          fetchProjectsFromSupabase().then(res => { if (res) setProjects(res); });
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'clients' }, () => {
          fetchClientsFromSupabase().then(res => { if (res) setClients(res); });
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

  // Log audit helper
  const addAudit = (action, section, recordId, diff) => {
    const actorEmail = activeAdminRole === 'super_admin' ? 'pablo@3xmag.ca' : 
                       activeAdminRole === 'project_manager' ? 'pm@3xmag.ca' : 'editor@3xmag.ca';
    const roleLabel = activeAdminRole === 'super_admin' ? 'Super Admin' :
                      activeAdminRole === 'project_manager' ? 'Project Manager' : 'Editor';
    const newEntry = {
      id: Date.now(),
      actor: `${actorEmail} (${roleLabel})`,
      action,
      section,
      recordId,
      diff,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };
    setAuditLogs(prev => [newEntry, ...prev]);
  };

  // Inquiry Actions
  const updateInquiryStatus = (id, newStatus) => {
    const old = inquiries.find(i => i.id === id);
    setInquiries(prev => prev.map(inq => inq.id === id ? { ...inq, status: newStatus } : inq));
    addAudit('UPDATE', 'Inquiries', id, `status: '${old?.status || 'Unknown'}' → '${newStatus}'`);
    updateInquiryStatusInSupabase(id, newStatus);
  };

  const updateInquiryAssignee = (id, newAssignee) => {
    const old = inquiries.find(i => i.id === id);
    setInquiries(prev => prev.map(inq => inq.id === id ? { ...inq, assignee: newAssignee } : inq));
    addAudit('UPDATE', 'Inquiries', id, `assignee: '${old?.assignee || 'Unassigned'}' → '${newAssignee}'`);
  };

  const addInquiryNote = (inquiryId, noteText) => {
    const authorName = activeAdminRole === 'super_admin' ? 'Pablo Arzate' : 
                       activeAdminRole === 'project_manager' ? 'Marcus Vance' : 'Editor Staff';
    const authorEmail = activeAdminRole === 'super_admin' ? 'pablo@3xmag.ca' : 'pm@3xmag.ca';
    const newNote = {
      id: 'n_' + Date.now(),
      author: authorName,
      role: activeAdminRole === 'super_admin' ? 'Super Admin' : 'Staff',
      date: new Date().toISOString().replace('T', ' ').substring(0, 16),
      text: noteText,
    };

    setInquiries(prev => prev.map(inq => {
      if (inq.id === inquiryId) {
        return { ...inq, notes: [...(inq.notes || []), newNote] };
      }
      return inq;
    }));
    addAudit('UPDATE', 'Inquiries', inquiryId, `Added internal note: "${noteText.substring(0, 30)}..."`);
    addInquiryNoteInSupabase(inquiryId, authorName, authorEmail, noteText);
  };

  const convertInquiryToProject = (inquiry, projectOverrides = {}) => {
    const newProjectId = 'p_' + Date.now();
    const newProject = {
      id: newProjectId,
      inquiryId: inquiry.id, // Store two-way relationship
      title: projectOverrides.title || `${inquiry.organization || inquiry.name} Survey`,
      sector: projectOverrides.sector || (inquiry.industry.toLowerCase().includes('mining') ? 'mining' :
              inquiry.industry.toLowerCase().includes('defense') ? 'defense' :
              inquiry.industry.toLowerCase().includes('collab') ? 'collab' : 'env'),
      method: projectOverrides.method || inquiry.services?.[0] || 'UAV Aeromagnetics',
      location: inquiry.location,
      lat: inquiry.lat || 45.42,
      lng: inquiry.lng || -75.70,
      show_on_map: false,
      pin_color: '#2563eb',
      status: 'active',
      stage: 'planning',
      start_date: new Date().toISOString().substring(0, 10),
      expected_delivery: '2026-08-30',
      project_lead: 'Pablo Arzate',
      contact_email: inquiry.email,
      timeline: inquiry.timeline,
      budget: inquiry.budget,
      public_summary: inquiry.projectType || 'Geophysical UAV survey deployment.',
      private_details: `Converted from Inquiry #${inquiry.id}. Contact: ${inquiry.name} (${inquiry.email})`,
      client_ids: [],
    };

    setProjects(prev => [newProject, ...prev]);
    // Store two-way relationship on inquiry record
    setInquiries(prev => prev.map(inq => inq.id === inquiry.id ? { ...inq, status: 'Won', projectId: newProjectId } : inq));
    addAudit('CREATE', 'Projects', newProjectId, `Converted from Inquiry #${inquiry.id}`);
    addAudit('UPDATE', 'Inquiries', inquiry.id, `Linked to Project ${newProjectId} (Won)`);
    saveProjectInSupabase(newProject);
    updateInquiryStatusInSupabase(inquiry.id, 'won');
    return newProject;
  };

  // Project Actions
  const saveProject = (projectData) => {
    if (projectData.id && projects.some(p => p.id === projectData.id)) {
      setProjects(prev => prev.map(p => p.id === projectData.id ? { ...p, ...projectData } : p));
      addAudit('UPDATE', 'Projects', projectData.id, `Saved project edits`);
      saveProjectInSupabase(projectData);
    } else {
      const newId = projectData.id || 'p_' + Date.now();
      const created = { ...projectData, id: newId };
      setProjects(prev => [created, ...prev]);
      addAudit('CREATE', 'Projects', newId, `Created project '${projectData.title}'`);
      saveProjectInSupabase(created);
    }
  };

  const deleteProject = (id) => {
    const p = projects.find(x => x.id === id);
    setProjects(prev => prev.filter(x => x.id !== id));
    addAudit('DELETE', 'Projects', id, `Deleted project '${p?.title || id}'`);
    deleteProjectFromSupabase(id);
  };

  const toggleProjectMapVisibility = (id) => {
    setProjects(prev => prev.map(p => {
      if (p.id === id) {
        const nextState = !p.show_on_map;
        addAudit('UPDATE', 'Map', id, `show_on_map: ${p.show_on_map} → ${nextState}`);
        toggleMapDisplayInSupabase(id, nextState);
        return { ...p, show_on_map: nextState };
      }
      return p;
    }));
  };

  const updateProjectPinColor = (id, color) => {
    setProjects(prev => prev.map(p => {
      if (p.id === id) {
        addAudit('UPDATE', 'Map', id, `pin_color: ${p.pin_color} → ${color}`);
        return { ...p, pin_color: color };
      }
      return p;
    }));
  };

  const updateProjectCoords = (id, lat, lng) => {
    setProjects(prev => prev.map(p => {
      if (p.id === id) {
        addAudit('UPDATE', 'Map', id, `coords: (${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}) → (${lat.toFixed(4)}, ${lng.toFixed(4)})`);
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
      addAudit('PUBLISH', 'Website Content', 'All', `Published ${count} content revisions (${summaryKeys})`);
    } else {
      addAudit('PUBLISH', 'Website Content', 'All', `Published 0 content revisions (all drafts up to date)`);
    }

    return count;
  };

  const restoreContentVersion = (section, key, val) => {
    updateContentDraft(section, key, val);
    addAudit('RESTORE', 'Website Content', key, `Restored draft to previous version`);
  };

  // Case Studies
  const saveCaseStudy = (study) => {
    if (study.id && caseStudies.some(c => c.id === study.id)) {
      setCaseStudies(prev => prev.map(c => c.id === study.id ? study : c));
      addAudit('UPDATE', 'Case Studies', study.id, `Updated case study '${study.title}'`);
    } else {
      const newStudy = { ...study, id: 'cs_' + Date.now() };
      setCaseStudies(prev => [newStudy, ...prev]);
      addAudit('CREATE', 'Case Studies', newStudy.id, `Created case study '${study.title}'`);
    }
  };

  // SEO
  const updateSeo = (pageKey, title, description) => {
    setSeoSettings(prev => ({
      ...prev,
      [pageKey]: { ...prev[pageKey], title, description }
    }));
    addAudit('UPDATE', 'SEO', pageKey, `Updated metadata for ${pageKey}`);
  };

  // Users & Roles
  const updateAdminUserRole = (userId, newRole) => {
    setAdminUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
    addAudit('UPDATE', 'Users & Roles', userId, `Changed role to ${newRole}`);
  };

  const toggleAdminUserActive = (userId) => {
    setAdminUsers(prev => prev.map(u => {
      if (u.id === userId) {
        const next = !u.active;
        addAudit('UPDATE', 'Users & Roles', userId, `active: ${u.active} → ${next}`);
        return { ...u, active: next };
      }
      return u;
    }));
  };

  const addClientFile = (fileData) => {
    const newFile = {
      id: 'f_' + Date.now(),
      date: new Date().toISOString().substring(0, 10),
      isReady: fileData.isReady !== undefined ? fileData.isReady : true,
      ...fileData
    };
    setClientFiles(prev => [newFile, ...prev]);
    addAudit('CREATE', 'Client Files', newFile.id, `Uploaded deliverable '${newFile.name}'`);
    return newFile;
  };

  const updateClientFile = (fileId, updates) => {
    setClientFiles(prev => prev.map(f => {
      if (f.id === fileId) {
        const next = { ...f, ...updates };
        addAudit('UPDATE', 'Client Files', fileId, `Updated file properties`);
        return next;
      }
      return f;
    }));
  };

  const deleteClientFile = (fileId) => {
    const f = clientFiles.find(x => x.id === fileId);
    setClientFiles(prev => prev.filter(x => x.id !== fileId));
    addAudit('DELETE', 'Client Files', fileId, `Deleted deliverable '${f?.name || fileId}'`);
  };

  // Client Actions
  const updateClient = (clientId, updates) => {
    setClients(prev => prev.map(c => {
      if (c.id === clientId) {
        const next = { ...c, ...updates };
        if (updates.status && updates.status !== c.status) {
          const actionText = (updates.status === 'deactivated' || updates.status === 'disabled') ? 'Deactivated' : 'Reactivated';
          addAudit('UPDATE', 'Clients', clientId, `${actionText} client portal access for '${next.name}'`);
          toggleClientStatusInSupabase(clientId, updates.status);
        } else {
          addAudit('UPDATE', 'Clients', clientId, `Updated client profile for '${next.name}'`);
        }
        saveClientInSupabase(next);
        return next;
      }
      return c;
    }));
  };

  const removeClient = (clientId) => {
    const client = clients.find(c => c.id === clientId);
    // 1. Remove client from clients list
    setClients(prev => prev.filter(c => c.id !== clientId));
    // 2. Unlink from any projects WITHOUT deleting the projects themselves
    setProjects(prev => prev.map(p => {
      if (p.client_ids && p.client_ids.includes(clientId)) {
        return {
          ...p,
          client_ids: p.client_ids.filter(id => id !== clientId)
        };
      }
      return p;
    }));
    // 3. Log audit entry with explicit note that projects are preserved
    addAudit('DELETE', 'Clients', clientId, `Revoked client portal access for '${client?.name || clientId}'. Associated projects preserved in directory.`);
    // 4. Remove from Supabase (projects remain completely safe!)
    deleteClientFromSupabase(clientId);
  };

  const addClient = (clientData) => {
    const newClient = {
      id: 'c_' + Date.now(),
      status: 'active',
      lastLogin: 'Never (Invited)',
      assignedProjectIds: [],
      ...clientData
    };
    setClients(prev => [newClient, ...prev]);
    addAudit('CREATE', 'Clients', newClient.id, `Created client account '${newClient.name}'`);
    saveClientInSupabase(newClient);
    return newClient;
  };

  return (
    <PortalMockStateContext.Provider value={{
      activeAdminRole,
      setActiveAdminRole,
      projects,
      inquiries,
      clients,
      clientFiles,
      siteContent,
      caseStudies,
      seoSettings,
      auditLogs,
      adminUsers,
      // Actions
      updateInquiryStatus,
      updateInquiryAssignee,
      addInquiryNote,
      convertInquiryToProject,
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
      updateAdminUserRole,
      toggleAdminUserActive,
      addClientFile,
      updateClientFile,
      deleteClientFile,
      updateClient,
      removeClient,
      addClient,
      // Client Portal state & actions
      activeClientId,
      setActiveClientId,
      activeClientProjectId,
      setActiveClientProjectId,
      isClientLoggedIn,
      setIsClientLoggedIn,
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

