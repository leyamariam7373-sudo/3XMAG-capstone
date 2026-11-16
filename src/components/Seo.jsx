import { useEffect } from 'react';

const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '');
const SITE_NAME = '3XMAG Technologies Inc.';
const SITE_DESCRIPTION = '3XMAG provides high-resolution UAV geophysical and remote sensing services for mining, defense, environmental, and infrastructure projects.';
const DEFAULT_IMAGE = '/hero-bg.png';
const DEFAULT_IMAGE_ALT = '3XMAG high-resolution UAV geophysical surveying operations';

const ROUTE_META = {
  home: {
    title: '3XMAG | UAV Geophysical Surveying & Remote Sensing',
    description: 'High-resolution UAV geophysical surveying and remote sensing for mining, defense, environmental monitoring, and infrastructure projects in Canada and North America.',
    keywords: 'UAV geophysical surveying, drone magnetics, LiDAR terrain mapping, radiometrics, environmental monitoring, mining exploration',
    type: 'website',
  },
  about: {
    title: 'About 3XMAG | UAV Survey Technology',
    description: 'Learn about 3XMAG Technologies Inc., our high-resolution aerial sensing mission, engineering principles, and research partnerships.',
    keywords: 'about 3XMAG, UAV survey technology, autonomous drone geophysics, Canadian remote sensing company',
    type: 'website',
  },
  procedures: {
    title: 'Survey Procedures & Data Integrity | 3XMAG',
    description: 'Explore 3XMAG survey procedures, operational safety, data quality controls, and delivery workflows for geophysical and remote sensing projects.',
    keywords: 'UAV survey procedures, geophysical data integrity, remote sensing workflow, aerial survey operations',
    type: 'website',
  },
  methods: {
    title: 'UAV Survey Methods & Capabilities | 3XMAG',
    description: 'Explore 3XMAG UAV aeromagnetics, LiDAR terrain profiling, multispectral imagery, and thermal remote sensing capabilities.',
    keywords: 'UAV aeromagnetics, LiDAR mapping, radiometrics, thermal surveying, geophysical methods',
    type: 'website',
  },
  'method-uav-mag': {
    title: 'UAV Aeromagnetics | Sub-Nanotesla Magnetic Mapping',
    description: 'High-sensitivity UAV aeromagnetic surveys for mineral exploration, UXO detection, structural mapping, and buried infrastructure.',
    keywords: 'UAV aeromagnetics, magnetic mapping, sub-nanotesla survey, mineral exploration, UXO detection',
    type: 'article',
  },
  'method-lidar': {
    title: 'Forestry LiDAR Mapping | 3XMAG',
    description: 'Multi-return LiDAR terrain profiling, canopy penetration, and biomass analytics for forestry, hydrology, and infrastructure projects.',
    keywords: 'forestry LiDAR, canopy penetration, digital elevation model, biomass mapping, terrain profiling',
    type: 'article',
  },
  'method-radiometrics': {
    title: 'Radiometrics & Thermal Surveys | 3XMAG',
    description: 'Multispectral and thermal remote sensing for pipeline monitoring, crop health, environmental mapping, and infrastructure inspections.',
    keywords: 'radiometrics, thermal imaging, multispectral survey, crop stress, pipeline monitoring',
    type: 'article',
  },
  'client-mining': {
    title: 'Mining & Critical Minerals Surveying | 3XMAG',
    description: 'High-resolution UAV magnetic surveys for critical mineral exploration, structural mapping, and drill-target prioritization.',
    keywords: 'mining survey, critical minerals exploration, UAV magnetic mapping, drill target identification',
    type: 'website',
  },
  'client-defense': {
    title: 'Defense & Government Surveying | 3XMAG',
    description: 'Autonomous UAV surveys for buried ordnance detection, military range safety, infrastructure tracing, and environmental remediation.',
    keywords: 'defense surveying, UXO detection, military range safety, buried ordnance mapping',
    type: 'website',
  },
  'client-env': {
    title: 'Environmental & Infrastructure Remote Sensing | 3XMAG',
    description: 'LiDAR, thermal, and multispectral drone surveys for hydrology, forestry, infrastructure, and environmental monitoring.',
    keywords: 'environmental remote sensing, LiDAR infrastructure surveys, hydrology mapping, forestry monitoring',
    type: 'website',
  },
  'client-collab': {
    title: 'Research & Collaboration UAV Projects | 3XMAG',
    description: 'Collaborative UAV sensor testing, quantum magnetometer calibration, and aerospace research led by 3XMAG Technologies Inc.',
    keywords: 'research collaboration, UAV payload testing, magnetometer calibration, aerospace engineering',
    type: 'website',
  },
  contact: {
    title: 'Contact 3XMAG | Project Consultation',
    description: 'Request a consultation for UAV geophysical surveys, LiDAR mapping, radiometrics, and remote sensing projects.',
    keywords: 'contact 3XMAG, UAV survey consultation, geophysical project inquiry, environmental remote sensing',
    type: 'website',
  },
  'admin-inquiries': {
    title: 'Inquiry Dashboard | 3XMAG',
    description: 'Internal project inquiry dashboard for 3XMAG.',
    keywords: '',
    type: 'website',
    robots: 'noindex, nofollow',
  },
};

function updateMetaTag(selector, attributes) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    document.head.appendChild(tag);
  }
  Object.entries(attributes).forEach(([key, value]) => {
    if (value) tag.setAttribute(key, value);
  });
  return tag;
}

function setCanonicalUrl(pathname) {
  const url = SITE_URL ? new URL(pathname, SITE_URL).toString() : '';
  if (url) {
    updateMetaTag('link[rel="canonical"]', { href: url });
    updateMetaTag('meta[property="og:url"]', { content: url });
  }
}

function buildJsonLd(route, pathname) {
  const pageUrl = SITE_URL ? new URL(pathname, SITE_URL).toString() : undefined;
  const logoUrl = SITE_URL ? `${SITE_URL}/favicon.svg` : '/favicon.svg';

  const baseOrganization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL || undefined,
    logo: logoUrl,
    description: SITE_DESCRIPTION,
    areaServed: 'Canada and North America',
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'project consultation',
      availableLanguage: 'en',
    },
  };

  const servicePage = ROUTE_META[route] || ROUTE_META.home;

  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: servicePage.title,
    description: servicePage.description,
    ...(pageUrl ? { url: pageUrl } : {}),
    inLanguage: 'en-CA',
    isPartOf: {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_URL || undefined,
    },
    about: {
      '@type': 'Thing',
      name: 'UAV geophysical surveying and remote sensing',
    },
    publisher: baseOrganization,
    image: SITE_URL ? `${SITE_URL}${DEFAULT_IMAGE}` : DEFAULT_IMAGE,
  };
}

export default function Seo({ route, pathname = '/' }) {
  const meta = ROUTE_META[route] || ROUTE_META.home;

  useEffect(() => {
    document.title = meta.title;

    updateMetaTag('meta[name="description"]', {
      name: 'description',
      content: meta.description,
    });
    updateMetaTag('meta[name="keywords"]', {
      name: 'keywords',
      content: meta.keywords,
    });
    updateMetaTag('meta[name="robots"]', {
      name: 'robots',
      content: meta.robots || 'index, follow, max-image-preview:large, max-snippet:-1',
    });

    updateMetaTag('meta[property="og:type"]', { property: 'og:type', content: meta.type });
    updateMetaTag('meta[property="og:title"]', { property: 'og:title', content: meta.title });
    updateMetaTag('meta[property="og:description"]', { property: 'og:description', content: meta.description });
    updateMetaTag('meta[property="og:site_name"]', { property: 'og:site_name', content: SITE_NAME });
    updateMetaTag('meta[property="og:image"]', { property: 'og:image', content: SITE_URL ? `${SITE_URL}${DEFAULT_IMAGE}` : DEFAULT_IMAGE });
    updateMetaTag('meta[property="og:image:alt"]', { property: 'og:image:alt', content: DEFAULT_IMAGE_ALT });
    updateMetaTag('meta[property="og:image:type"]', { property: 'og:image:type', content: 'image/png' });
    updateMetaTag('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });
    updateMetaTag('meta[name="twitter:title"]', { name: 'twitter:title', content: meta.title });
    updateMetaTag('meta[name="twitter:description"]', { name: 'twitter:description', content: meta.description });
    updateMetaTag('meta[name="twitter:image"]', { name: 'twitter:image', content: SITE_URL ? `${SITE_URL}${DEFAULT_IMAGE}` : DEFAULT_IMAGE });
    updateMetaTag('meta[name="twitter:image:alt"]', { name: 'twitter:image:alt', content: DEFAULT_IMAGE_ALT });

    setCanonicalUrl(pathname);

    let script = document.head.querySelector('script[data-seo-jsonld]');
    if (!script) {
      script = document.createElement('script');
      script.type = 'application/ld+json';
      script.dataset.seoJsonld = 'true';
      document.head.appendChild(script);
    }
    script.textContent = JSON.stringify(buildJsonLd(route, pathname));

    return () => {
      script.remove();
    };
  }, [meta, pathname, route]);

  return null;
}
