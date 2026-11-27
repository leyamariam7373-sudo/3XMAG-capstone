import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import DroneModel3D from '../components/DroneModel3D';
import OLInteractiveMap from '../components/OLInteractiveMap';
import CaseStudyCard from '../components/CaseStudyCard';
import { useCategories } from '../context/CategoryContext';
import { homeTiles } from '../content/caseStudyModel.js';
import { ArrowRight, Target, Layers, Activity } from 'lucide-react';

const SECTOR_IDS = ['mining', 'defense', 'env', 'collab'];

const SERVICES = [
  { num: '01', key: 'mag', icon: <Target size={16} /> },
  { num: '02', key: 'lidar', icon: <Layers size={16} /> },
  { num: '03', key: 'radiometrics', icon: <Activity size={16} /> },
];

const DRONE_PHOTOS = ['photo_main', 'photo_frame', 'photo_sensor', 'photo_avionics'];
const DRONE_SPECS = [
  ['wingspan', 'Wingspan'],
  ['endurance', 'Endurance'],
  ['payload_capacity', 'Payload'],
  ['noise_compensation', 'Noise compensation'],
  ['flight_speed', 'Survey speed'],
];

export default function Home() {
  const { navigateTo, publicCaseStudies = [] } = useContext(AppContext);
  const { getCategoryName } = useCategories();
  const c = useContent();

  const sectors = SECTOR_IDS.map((id) => ({
    id: `client-${id}`,
    name: c.text(`industries.${id}.title`),
    photo: c.image(`industries.${id}.photo`),
  }));

  // Published case studies, featured first.
  const cases = homeTiles(publicCaseStudies);

  const dronePhotos = DRONE_PHOTOS.map((k) => c.image(`hardware.drone.${k}`)).filter((p) => p.src);
  const droneSpecs = DRONE_SPECS.map(([k, label]) => [label, c.text(`hardware.drone.${k}`)]).filter(([, v]) => v);
  const hero = c.image('home.hero.bg_image');
  const mapReference = c.image('map.reference_photo');
  const disclaimer = c.text('map.disclaimer');

  return (
    <div className="home-page">

      {/* ── HERO ── */}
      <section className="hero-section" id="hero">
        {/* Cinematic background image */}
        <div
          className="hero-bg-image"
          role="img"
          aria-label={hero.alt}
          style={{ backgroundImage: `url("${hero.src}")` }}
        />
        {/* Film grain */}
        <div className="hero-grain" />

        {/* Main headline */}
        <div className="hero-content animate-fade-in">
          <h1 className="hero-title" style={{ whiteSpace: 'pre-line' }}>
            {c.text('home.hero.title')}
          </h1>
        </div>

        {/* Bottom info strip — Anduril style */}
        <div className="hero-meta-strip animate-fade-in-delay">
          <div className="hero-meta-item">
            <span>{c.text('home.hero.badge_autonomy')}</span>
          </div>
          <div className="hero-meta-divider" />
          <div className="hero-meta-item">
            <span>{c.text('home.hero.badge_est')}</span>
          </div>
          <div className="hero-meta-divider" />
          <div className="hero-meta-item">
            <span>{c.text('home.hero.location')}</span>
          </div>
          <div className="hero-meta-divider" />
          <button className="hero-meta-cta" onClick={() => navigateTo('methods')}>
            <span className="hero-arrow">→</span>
            <span>{c.text('home.hero.cta_methods')}</span>
          </button>
        </div>
      </section>

      {/* ── PRODUCT / INDUSTRY GRID ── */}
      <section className="products-section" id="industries">
        <div
          className="products-grid"
          style={{ gridTemplateColumns: '1fr 1fr 1fr', gridTemplateRows: 'auto auto' }}
        >
          {/* Featured tile — full width */}
          <div
            className="product-tile product-tile--featured"
            onClick={() => navigateTo(sectors[0].id)}
            style={{ gridColumn: '1 / -1' }}
          >
            <img src={sectors[0].photo.src} alt={sectors[0].photo.alt} />
            <div className="product-tile-overlay" />
            <span className="product-tile-name">{sectors[0].name}</span>
            <span className="product-tile-arrow">↗</span>
          </div>

          {/* Three regular tiles */}
          {sectors.slice(1).map((sector) => (
            <div
              key={sector.id}
              className="product-tile product-tile--regular"
              onClick={() => navigateTo(sector.id)}
            >
              <img src={sector.photo.src} alt={sector.photo.alt} />
              <div className="product-tile-overlay" />
              <span className="product-tile-name">{sector.name}</span>
              <span className="product-tile-arrow">↗</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── SERVICES — Numbered list ── */}
      <section className="services-section" id="methods">
        <div className="container">
          <div className="services-header">
            <div className="services-header-left">
              <span className="section-badge">{c.text('methods.overview.badge')}</span>
              <h2 className="section-title" style={{ marginTop: '0.5rem', whiteSpace: 'pre-line' }}>
                {c.text('methods.overview.heading')}
              </h2>
            </div>
            <div className="services-header-right">
              {c.text('methods.overview.desc')}
            </div>
          </div>

          <div className="services-list">
            {SERVICES.map((svc) => (
              <div
                key={svc.num}
                className="service-item"
                onClick={() => navigateTo('methods')}
              >
                <span className="service-num">{svc.num}</span>
                <div className="service-body">
                  <h3 className="service-title">{c.text(`methods.${svc.key}.title`)}</h3>
                  <p className="service-desc">{c.text(`methods.${svc.key}.desc`)}</p>
                </div>
                <span className="service-cta">{c.text('methods.overview.link')}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3D DRONE MODEL ── */}
      <section className="drone-3d-section" id="drone">
        <div className="container">
          <div className="section-header text-center" style={{ marginBottom: '2rem' }}>
            <span className="section-badge">{c.text('hardware.drone.badge')}</span>
            <h2 className="section-title" style={{ marginTop: '0.5rem' }}>
              {c.text('hardware.drone.model_name')}
            </h2>
            <p className="section-subtitle" style={{ marginTop: '0.75rem', margin: '0.75rem auto 0' }}>
              {c.text('hardware.drone.description')}
            </p>
          </div>
          <div style={{ maxWidth: '1280px', margin: '3rem auto 0', width: '100%' }}>
            <DroneModel3D />
          </div>
          {droneSpecs.length > 0 && (
            <dl className="drone-specs">
              {droneSpecs.map(([label, value]) => (
                <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
          )}
          {dronePhotos.length > 0 && (
            <div className="drone-photos" id="drone-photos">
              {dronePhotos.map((p) => (
                <figure key={p.alt}>
                  <img src={p.src} alt={p.alt} />
                  <figcaption>{p.alt}</figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── INTERACTIVE MAP ── */}
      <section className="map-section" id="map">
        <div className="container">
          <div className="section-header" style={{ marginBottom: '2rem' }}>
            <span className="section-badge">{c.text('map.badge')}</span>
            <h2 className="section-title" style={{ marginTop: '0.5rem' }}>
              {c.text('map.headline')}
            </h2>
            <p className="section-subtitle" style={{ marginTop: '0.75rem' }}>
              {c.text('map.subhead')}
            </p>
          </div>
          <OLInteractiveMap />
          {disclaimer && <p className="map-disclaimer">{disclaimer}</p>}
          {mapReference.src && <img className="map-reference" src={mapReference.src} alt={mapReference.alt} />}
        </div>
      </section>

      {/* ── CASE STUDIES ── */}
      <section className="cases-section" id="cases">
        <div className="cases-header">
          <div>
            <span className="section-badge">{c.text('cases.section.badge')}</span>
            <h2 className="section-title" style={{ marginTop: '0.5rem' }}>
              {c.text('cases.section.heading')}
            </h2>
          </div>
          <button className="btn-arrow" onClick={() => navigateTo('case-studies')}>
            <span className="arrow">→</span>
            <span>{c.text('cases.section.all')}</span>
          </button>
        </div>

        <div className={`cases-grid ${cases.length === 3 ? 'cases-grid--three' : ''}`}>
          {cases.map((study) => (
            <CaseStudyCard
              key={study.id}
              study={study}
              categoryName={study.sector ? getCategoryName(study.sector) : ''}
              readLabel={c.text('cases.section.read')}
            />
          ))}
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section className="cta-banner-section text-center" id="contact">
        <div className="container">
          <h2 className="cta-banner-title">
            {c.text('wizard.header_title')}
          </h2>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              {c.text('home.hero.cta_contact')} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

    </div>
  );
}
