
import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import DroneModel3D from '../components/DroneModel3D';
import OLInteractiveMap from '../components/OLInteractiveMap';
import {
  ArrowRight,
  Target,
  Layers,
  Activity,
} from 'lucide-react';

const baseSectors = [
  {
    id: 'client-mining',
    key: 'industries.mining.title',
    defaultName: 'Mining & Critical Minerals',
    img: '/sector-mining.png',
    featured: true,
  },
  {
    id: 'client-defense',
    key: 'industries.defense.title',
    defaultName: 'Defense & Government',
    img: '/sector-defense.png',
    featured: false,
  },
  {
    id: 'client-env',
    key: 'industries.env.title',
    defaultName: 'Environmental & Infrastructure',
    img: '/sector-env.png',
    featured: false,
  },
  {
    id: 'client-collab',
    key: 'industries.collab.title',
    defaultName: 'Special Collaboration',
    img: '/sector-collab.png',
    featured: false,
  },
];

export default function Home() {
  const { navigateTo, liveSiteContent } = useContext(AppContext);

  const getField = (section, key, fallback) => {
    return liveSiteContent?.[section]?.[key]?.draft || fallback;
  };

  const sectorImageKeys = {
    'client-mining': 'industries.mining.photo',
    'client-defense': 'industries.defense.photo',
    'client-env': 'industries.env.photo',
    'client-collab': 'industries.collab.photo',
  };

  const sectors = baseSectors.map((sector) => ({
    ...sector,
    name: getField('industries', sector.key, sector.defaultName),
    img: getField(
      'industries',
      sectorImageKeys[sector.id],
      sector.img
    ),
  }));

  const dynamicCaseStudies = [
    {
      id: 'client-defense',
      tag: getField(
        'cases',
        'cases.cs1.tag',
        'Defense & Remediation'
      ),
      title: getField(
        'cases',
        'cases.cs1.title',
        'Mer Bleue Ordnance Mapping'
      ),
      desc: getField(
        'cases',
        'cases.cs1.desc',
        'Triaxial magnetometer array scanning Ottawa wetlands to map legacy ordnance anomalies with centimeter-level positional accuracy.'
      ),
      img: getField(
        'cases',
        'cases.cs1.photo_cover',
        '/case-uxo.png'
      ),
    },
    {
      id: 'client-env',
      tag: getField(
        'cases',
        'cases.cs2.tag',
        'Environmental Analytics'
      ),
      title: getField(
        'cases',
        'cases.cs2.title',
        'Ottawa Biomass & Volume Audit'
      ),
      desc: getField(
        'cases',
        'cases.cs2.desc',
        'Multi-return LiDAR arrays deployed over commercial forestry grids to map vertical canopy metrics and biomass indices.'
      ),
      img: getField(
        'cases',
        'cases.cs2.photo_cover',
        '/case-lidar.png'
      ),
    },
  ];

  const coreServices = [
    {
      num: '01',
      title: getField(
        'methods',
        'methods.mag.title',
        'UAV Aeromagnetics'
      ),
      desc: getField(
        'methods',
        'methods.mag.desc',
        'High-resolution, sub-nanotesla triaxial magnetic anomaly mapping utilizing custom electromagnetically isolated drone frames. Detect structural contacts, shear zones, and geological formations hidden beneath thick overburden.'
      ),
      icon: <Target size={16} />,
    },
    {
      num: '02',
      title: getField(
        'methods',
        'methods.lidar.title',
        'LiDAR Terrain Profiling'
      ),
      desc: getField(
        'methods',
        'methods.lidar.desc',
        'High-density 3D point clouds penetrating dense canopy to generate bare-earth Digital Elevation Models and volumetric audits. Multi-return systems delivering centimeter-level vertical accuracy.'
      ),
      icon: <Layers size={16} />,
    },
    {
      num: '03',
      title: getField(
        'methods',
        'methods.radiometrics.title',
        'Radiometry & Thermal'
      ),
      desc: getField(
        'methods',
        'methods.radiometrics.desc',
        'Multispectral and thermal infrared surface scanning for environmental site assessments, pipeline corridors, and moisture indices. Full spectral calibration against ground truth panels.'
      ),
      icon: <Activity size={16} />,
    },
  ];

  return (
    <div className="home-page">

      {/* HERO */}
      <section className="hero-section" id="hero">
        <div
          className="hero-bg-image"
          style={{
            backgroundImage: `url("${getField(
              'hero',
              'home.hero.bg_image',
              '/hero-bg.png'
            )}")`,
          }}
        />

        <div className="hero-grain" />

        <div className="hero-content animate-fade-in">
          <h1
            className="hero-title"
            style={{ whiteSpace: 'pre-line' }}
          >
            {getField(
              'hero',
              'home.hero.title',
              'High-Resolution\nUAV Geophysical\nSurveying'
            )}
          </h1>
        </div>

        <div className="hero-meta-strip animate-fade-in-delay">
          <div className="hero-meta-item">
            <span>
              {getField(
                'hero',
                'home.hero.badge_autonomy',
                'Autonomy For Every Survey'
              )}
            </span>
          </div>

          <div className="hero-meta-divider" />

          <div className="hero-meta-item">
            <span>
              {getField(
                'hero',
                'home.hero.badge_est',
                'Est. 2018'
              )}
            </span>
          </div>

          <div className="hero-meta-divider" />

          <div className="hero-meta-item">
            <span>
              {getField(
                'hero',
                'home.hero.location',
                'Ottawa, Canada'
              )}
            </span>
          </div>

          <div className="hero-meta-divider" />

          <button
            className="hero-meta-cta"
            onClick={() => navigateTo('methods')}
          >
            <span className="hero-arrow">→</span>
            <span>
              {getField(
                'hero',
                'home.hero.cta_methods',
                'Explore Methods'
              )}
            </span>
          </button>
        </div>
      </section>

      {/* INDUSTRIES */}
      <section className="products-section" id="industries">
        <div
          className="products-grid"
          style={{
            gridTemplateColumns: '1fr 1fr 1fr',
            gridTemplateRows: 'auto auto',
          }}
        >
          <div
            className="product-tile product-tile--featured"
            onClick={() => navigateTo(sectors[0].id)}
            style={{ gridColumn: '1 / -1' }}
          >
            <img
              src={sectors[0].img}
              alt={sectors[0].name}
            />

            <div className="product-tile-overlay" />

            <span className="product-tile-name">
              {sectors[0].name}
            </span>

            <span className="product-tile-arrow">↗</span>
          </div>

          {sectors.slice(1).map((sector) => (
            <div
              key={sector.id}
              className="product-tile product-tile--regular"
              onClick={() => navigateTo(sector.id)}
            >
              <img
                src={sector.img}
                alt={sector.name}
              />

              <div className="product-tile-overlay" />

              <span className="product-tile-name">
                {sector.name}
              </span>

              <span className="product-tile-arrow">↗</span>
            </div>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section className="services-section" id="methods">
        <div className="container">

          <div className="services-header">
            <div className="services-header-left">
              <span className="section-badge">
                Capabilities
              </span>

              <h2
                className="section-title"
                style={{ marginTop: '0.5rem' }}
              >
                High-Resolution<br />
                Products &amp; Services
              </h2>
            </div>

            <div className="services-header-right">
              {getField(
                'methods',
                'methods.overview.desc',
                'We deploy custom-engineered, multi-sensor UAV payloads with active EMI motor isolation — bridging the gap between low-resolution satellite sweeps and expensive manned flight programs.'
              )}
            </div>
          </div>

          <div className="services-list">
            {coreServices.map((service) => (
              <div
                key={service.num}
                className="service-item"
                onClick={() => navigateTo('methods')}
              >
                <span className="service-num">
                  {service.num}
                </span>

                <div className="service-body">
                  <h3 className="service-title">
                    {service.title}
                  </h3>

                  <p className="service-desc">
                    {service.desc}
                  </p>
                </div>

                <span className="service-cta">
                  Learn More →
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3D DRONE MODEL */}
      <section className="drone-3d-section" id="drone">
        <div className="container">

          <div
            className="section-header text-center"
            style={{ marginBottom: '2rem' }}
          >
            <span className="section-badge">
              Subsurface Intelligence
            </span>

            <h2
              className="section-title"
              style={{ marginTop: '0.5rem' }}
            >
              {getField(
                'hardware',
                'drone.model_name',
                '3XMAG-X6 Survey Drone'
              )}
            </h2>

            <p
              className="section-subtitle"
              style={{
                margin: '0.75rem auto 0',
              }}
            >
              {getField(
                'hardware',
                'drone.description',
                'Interactive hardware inspector — custom composite hexacopter with active blue-gimbal magnetometer array.'
              )}
            </p>
          </div>

          <div
            style={{
              maxWidth: '1280px',
              margin: '3rem auto 0',
              width: '100%',
            }}
          >
            <DroneModel3D />
          </div>
        </div>
      </section>

      {/* INTERACTIVE MAP */}
      <section className="map-section" id="map">
        <div className="container">

          <div
            className="section-header"
            style={{ marginBottom: '2rem' }}
          >
            <span className="section-badge">
              Field Operations
            </span>

            <h2
              className="section-title"
              style={{ marginTop: '0.5rem' }}
            >
              {getField(
                'map',
                'map.headline',
                'Survey Operations Map'
              )}
            </h2>

            <p
              className="section-subtitle"
              style={{ marginTop: '0.75rem' }}
            >
              {getField(
                'map',
                'map.subhead',
                'Explore field deployments across Canada and North America. Click any pin to view project details.'
              )}
            </p>
          </div>

          <OLInteractiveMap />

        </div>
      </section>

      {/* CASE STUDIES */}
      <section className="cases-section" id="cases">
        <div className="cases-header">
          <div>
            <span className="section-badge">
              Case Files
            </span>

            <h2
              className="section-title"
              style={{ marginTop: '0.5rem' }}
            >
              Priority Engagements
            </h2>
          </div>

          <button
            className="btn-arrow"
            onClick={() => navigateTo('client-defense')}
          >
            <span className="arrow">→</span>
            <span>All Case Studies</span>
          </button>
        </div>

        <div className="cases-grid">
          {dynamicCaseStudies.map((study) => (
            <div
              key={study.id}
              className="case-tile"
              onClick={() => navigateTo(study.id)}
            >
              <img
                src={study.img}
                alt={study.title}
              />

              <div className="case-tile-overlay" />

              <div className="case-tile-body">
                <span className="case-tile-tag">
                  {study.tag}
                </span>

                <h4 className="case-tile-title">
                  {study.title}
                </h4>

                <p
                  style={{
                    fontSize: '0.82rem',
                    color: 'rgba(255,255,255,0.5)',
                    marginBottom: '0.75rem',
                    lineHeight: 1.6,
                    fontFamily: 'var(--font-body)',
                    fontWeight: 400,
                  }}
                >
                  {study.desc}
                </p>

                <button className="case-tile-cta">
                  Read Case Study →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CONTACT CTA */}
      <section
        className="cta-banner-section text-center"
        id="contact"
      >
        <div className="container">
          <h2 className="cta-banner-title">
            {getField(
              'wizard',
              'wizard.header_title',
              'Ready to launch your aerial survey operation?'
            )}
          </h2>

          <div className="cta-banner-actions">
            <button
              onClick={() => navigateTo('contact')}
              className="btn btn-primary"
            >
              Contact Us
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

    </div>
  );
}
