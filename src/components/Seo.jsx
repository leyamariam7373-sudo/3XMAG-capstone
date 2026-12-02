import { useContext, useEffect, useMemo } from 'react';
import { AppContext } from '../context/AppContext';
import { findBySlug } from '../content/caseStudyModel.js';
import { useContent } from '../content/useContent';

const SITE_URL = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '');
const SITE_NAME = '3XMAG Technologies Inc.';
const SITE_DESCRIPTION = '3XMAG Technologies Inc. is an Ottawa-based geophysics and subsurface-intelligence company.';
const DEFAULT_IMAGE = '/hero-bg.png';
const DEFAULT_IMAGE_ALT = 'UAV survey aircraft over natural terrain';

const ROUTE_META = {
  'case-studies': {
    keywords: 'geophysics case studies, UAV magnetometry',
    type: 'website',
  },
  home: {
    keywords: 'UAV geophysics, aerial magnetometry, geophysical interpretation',
    type: 'website',
  },
  about: {
    keywords: '3XMAG, Ottawa geophysics company',
    type: 'website',
  },
  procedures: {
    keywords: 'geophysical survey design, processing and interpretation',
    type: 'website',
  },
  methods: {
    keywords: 'UAV magnetometry, geophysical processing, GIS',
    type: 'website',
  },
  'method-uav-mag': {
    keywords: 'UAV magnetometry, magnetic anomaly mapping',
    type: 'article',
  },
  'method-lidar': {
    keywords: 'ground magnetometry, gravity surveying, audio-magnetotellurics',
    type: 'article',
  },
  'method-radiometrics': {
    keywords: 'geophysics research and development, sensor integration',
    type: 'article',
  },
  'client-mining': {
    keywords: 'mining and energy geophysics, magnetic survey',
    type: 'website',
  },
  'client-defense': {
    keywords: 'defence geophysics, UXO-related anomaly assessment, field validation',
    type: 'website',
  },
  'client-env': {
    keywords: 'environmental geophysics, hydrological investigation',
    type: 'website',
  },
  contact: {
    keywords: 'discuss a geophysics project',
    type: 'website',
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

function buildJsonLd(servicePage, pathname) {
  const pageUrl = SITE_URL ? new URL(pathname, SITE_URL).toString() : undefined;
  const logoUrl = SITE_URL ? `${SITE_URL}/favicon.svg` : '/favicon.svg';

  const baseOrganization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_URL || undefined,
    logo: logoUrl,
    description: SITE_DESCRIPTION,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'project consultation',
      availableLanguage: 'en',
    },
  };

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
      name: 'UAV geophysics and aerial magnetometry',
    },
    publisher: baseOrganization,
    image: SITE_URL ? `${SITE_URL}${DEFAULT_IMAGE}` : DEFAULT_IMAGE,
  };
}

export default function Seo({ route, pathname = '/' }) {
  const known = ROUTE_META[route] ? route : 'home';
  const c = useContent();
  // Titles and descriptions are editable (Content manager -> Global & SEO).
  const { publicCaseStudies = [], caseSlug } = useContext(AppContext) || {};
  const study = known === 'case-studies' && caseSlug ? findBySlug(publicCaseStudies, caseSlug) : null;
  const title = study ? `${study.title} | 3XMAG` : c.text(`seo.${known}.title`).replace(/\s+/g, ' ').trim(); // a line break has no place in the browser tab
  const description = study?.summary || c.text(`seo.${known}.description`).replace(/\s+/g, ' ').trim();
  const meta = useMemo(() => ({ ...ROUTE_META[known], title, description }), [known, title, description]);

  // an uploaded browser tab icon replaces the built-in one
  const favicon = c.image('header.favicon').src;
  useEffect(() => {
    const icon = document.head.querySelector('link[rel="icon"]');
    if (!icon) return;
    icon.setAttribute('href', favicon || '/favicon.svg');
    if (favicon) icon.removeAttribute('type'); else icon.setAttribute('type', 'image/svg+xml');
  }, [favicon]);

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
      content: 'index, follow, max-image-preview:large, max-snippet:-1',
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
    script.textContent = JSON.stringify(buildJsonLd(meta, pathname));

    return () => {
      script.remove();
    };
  }, [meta, pathname]);

  return null;
}
