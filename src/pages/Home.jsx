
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

const sectors = [
  {
    id: 'client-mining',
    name: 'Mining & Critical Minerals',
    img: '/sector-mining.png',
    featured: true,
  },
  {
    id: 'client-defense',
    name: 'Defense & Government',
    img: '/sector-defense.png',
    featured: false,
  },
  {
    id: 'client-env',
    name: 'Environmental & Infrastructure',
    img: '/sector-env.png',
    featured: false,
  },
  {
    id: 'client-collab',
    name: 'Special Collaboration',
    img: '/sector-collab.png',
    featured: false,
  },
];

const coreServices = [
  {
    num: '01',
    title: 'UAV Aeromagnetics',
    desc: 'High-resolution, sub-nanotesla triaxial magnetic anomaly mapping utilizing custom electromagnetically isolated drone frames. Detect structural contacts, shear zones, and geological formations hidden beneath thick overburden.',
    icon: <Target size={16} />,
  },
  {
    num: '02',
    title: 'LiDAR Terrain Profiling',
    desc: 'High-density 3D point clouds penetrating dense canopy to generate bare-earth Digital Elevation Models and volumetric audits. Multi-return systems delivering centimeter-level vertical accuracy.',
    icon: <Layers size={16} />,
  },
  {
    num: '03',
    title: 'Radiometry & Thermal',
    desc: 'Multispectral and thermal infrared surface scanning for environmental site assessments, pipeline corridors, and moisture indices. Full spectral calibration against ground truth panels.',
    icon: <Activity size={16} />,
  },
];

const caseStudies = [
  {
    id: 'client-defense',
    tag: 'Defense & Remediation',
    title: 'Mer Bleue Ordnance Mapping',
    desc: 'Triaxial magnetometer array scanning Ottawa wetlands to map legacy ordnance anomalies with centimeter-level positional accuracy.',
    img: '/case-uxo.png',
  },
  {
    id: 'client-env',
    tag: 'Environmental Analytics',
    title: 'Ottawa Biomass & Volume Audit',
    desc: 'Multi-return LiDAR arrays deployed over commercial forestry grids to map vertical canopy metrics and biomass indices.',
    img: '/case-lidar.png',
  },
];

export default function Home() {
  const { navigateTo } = useContext(AppContext);

  return (
    <div className="home-page">

      {/* HERO */}
      <section className="hero-section">
        <div className="hero-bg-image" />
        <div className="hero-grain" />

        <div className="hero-content animate-fade-in">
          <h1 className="hero-title">
            High-Resolution<br />
            UAV Geophysical<br />
            Surveying
          </h1>
        </div>

        <div className="hero-meta-strip animate-fade-in-delay">
          <div className="hero-meta-item">
            <span>Autonomy For</span>
            <span>Every Survey</span>
          </div>

          <div className="hero-meta-divider" />

          <div className="hero-meta-item">
            <span>Est. 2018</span>
          </div>

          <div className="hero-meta-divider" />

          <div className="hero-meta-item">
            <span>Ottawa, Canada</span>
          </div>

          <div className="hero-meta-divider" />

          <button
            className="hero-meta-cta"
            onClick={() => navigateTo('methods')}
          >
            <span className="hero-arrow">→</span>
            <span>Explore Methods</span>
          </button>
        </div>
      </section>

      {/* PRODUCT / INDUSTRY GRID */}
      <section className="products-section">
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

            <span className="product-tile-arrow">
              ↗
            </span>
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

              <span className="product-tile-arrow">
                ↗
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section className="services-section">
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
              We deploy custom-engineered, multi-sensor UAV
              payloads with active EMI motor isolation —
              bridging the gap between low-resolution satellite
              sweeps and expensive manned flight programs.
            </div>
          </div>

          <div className="services-list">
            {coreServices.map((svc) => (
              <div
                key={svc.num}
                className="service-item"
                onClick={() => navigateTo('methods')}
              >
                <span className="service-num">
                  {svc.num}
                </span>

                <div className="service-body">
                  <h3 className="service-title">
                    {svc.title}
                  </h3>

                  <p className="service-desc">
                    {svc.desc}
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

      {/* INTERACTIVE MAP */}
      <section className="map-section">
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
              Survey Operations Map
            </h2>

            <p
              className="section-subtitle"
              style={{ marginTop: '0.75rem' }}
            >
              Explore field deployments across Canada and North
              America. Click any pin to view project details.
            </p>
          </div>

          <OLInteractiveMap />

        </div>
      </section>

      {/* 3D DRONE MODEL */}
      <section className="drone-3d-section">
        <div className="container">

          <div
            className="section-header text-center"
            style={{ marginBottom: '2rem' }}
          >
            <span className="section-badge">
              Autonomous Hardware
            </span>

            <h2
              className="section-title"
              style={{ marginTop: '0.5rem' }}
            >
              3XMAG-X6 Survey Drone
            </h2>

            <p
              className="section-subtitle"
              style={{ margin: '0.75rem auto 0' }}
            >
              Interactive hardware inspector — custom composite
              hexacopter with active blue-gimbal magnetometer array.
            </p>
          </div>

          <div
            style={{
              maxWidth: '960px',
              margin: '3rem auto 0',
            }}
          >
            <DroneModel3D />
          </div>

        </div>
      </section>

      {/* CASE STUDIES */}
      <section className="cases-section">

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
          {caseStudies.map((c) => (
            <div
              key={c.id}
              className="case-tile"
              onClick={() => navigateTo(c.id)}
            >
              <img
                src={c.img}
                alt={c.title}
              />

              <div className="case-tile-overlay" />

              <div className="case-tile-body">
                <span className="case-tile-tag">
                  {c.tag}
                </span>

                <h4 className="case-tile-title">
                  {c.title}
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
                  {c.desc}
                </p>

                <button className="case-tile-cta">
                  Read Case Study →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="cta-banner-section text-center">
        <div className="container">

          <h2 className="cta-banner-title">
            Ready to launch your aerial survey operation?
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
