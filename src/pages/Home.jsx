import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import DroneModel3D from '../components/DroneModel3D';
import OLInteractiveMap from '../components/OLInteractiveMap';
import CaseStudyCard from '../components/CaseStudyCard';
import ViewAllCasesTile from '../components/ViewAllCasesTile';
import { useCategories } from '../context/CategoryContext';
import { homeCases } from '../content/caseStudyModel.js';
import { Target, Layers, Activity } from 'lucide-react';

const SECTOR_IDS = ['mining', 'defense', 'env'];

// The four service steps, in this order.
const SERVICES = [
  { num: '01', step: 1, icon: <Target size={16} /> },
  { num: '02', step: 2, icon: <Layers size={16} /> },
  { num: '03', step: 3, icon: <Activity size={16} /> },
  { num: '04', step: 4, icon: <Activity size={16} /> },
];

const DRONE_PHOTOS = ['photo_main', 'photo_frame', 'photo_sensor', 'photo_avionics'];

export default function Home() {
  const { navigateTo, publicCaseStudies = [] } = useContext(AppContext);
  const { getCategoryName } = useCategories();
  const c = useContent();

  const sectors = SECTOR_IDS.map((id) => ({
    id: `client-${id}`,
    name: [c.text(`industries.${id}.nav_label`), c.text(`industries.${id}.highlight`)].map((t) => t.trim()).filter(Boolean).join(' — '),
    photo: c.image(`industries.${id}.photo`),
  }));

  // The case studies ticked "Show on the home page" in the admin.
  const cases = homeCases(publicCaseStudies);

  // Top row: two wider tiles for the inquiry form and the case studies. Bottom row: the three industries.
  const tiles = [
    { id: 'contact', wide: true, name: [c.text('home.hero.cta_project'), c.text('home.tile.contact_line')].map((t) => t.trim()).filter(Boolean).join(' — '), photo: c.image('industries.collab.photo') },
    { id: 'case-studies', wide: true, name: [c.text('cases.section.tile_label'), c.text('cases.section.tile_line')].map((t) => t.trim()).filter(Boolean).join(' — '), photo: c.image('cases.section.tile_photo') },
    ...sectors,
  ];

  const dronePhotos = DRONE_PHOTOS.map((k) => c.image(`hardware.drone.${k}`)).filter((p) => p.src);
  // one "Name: value" per line
  const droneSpecs = c.text('hardware.drone.specs').split('\n').map((line) => {
    const at = line.indexOf(':');
    return at < 0 ? ['', line.trim()] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  }).filter(([, value]) => value);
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
      </section>

      {/* ── INDUSTRY, CASE STUDY AND INQUIRY GRID ── */}
      <section className="products-section" id="industries">
        <div className="products-grid">
          {tiles.map((tile) => (
            <div
              key={tile.id}
              className={`product-tile product-tile--regular${tile.wide ? ' product-tile--wide' : ''}`}
              onClick={() => navigateTo(tile.id)}
            >
              <img src={tile.photo.src} alt={tile.photo.alt} />
              <div className="product-tile-overlay" />
              <span className="product-tile-name">{tile.name}</span>            </div>
          ))}
        </div>
      </section>

      {/* ── PROBLEM STATEMENT, then the END-TO-END SERVICE in four steps ── */}
      <section className="services-section" id="methods">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title" style={{ whiteSpace: 'pre-line' }}>
              {c.text('methods.overview.heading')}
            </h2>
            <p className="section-subtitle" style={{ marginTop: '0.75rem' }}>
              {c.text('methods.overview.desc')}
            </p>
            {c.image('methods.overview.photo').src && <img className="services-photo" src={c.image('methods.overview.photo').src} alt={c.image('methods.overview.photo').alt} />}
          </div>

          <span className="section-badge">{c.text('methods.overview.badge')}</span>
          <div className="services-list">
            {SERVICES.map((svc) => (
              <div key={svc.num} className="service-item">
                <span className="service-num">{svc.num}</span>
                <div className="service-body">
                  <h3 className="service-title">{c.text(`methods.step${svc.step}_title`)}</h3>
                  <p className="service-desc">{c.text(`methods.step${svc.step}_desc`)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3D DRONE MODEL ── */}
      <section className="drone-3d-section" id="drone">
        <div className="container">
          <div className="section-header" style={{ marginBottom: '2rem' }}>
            <h2 className="section-title">
              {c.text('hardware.drone.model_name')}
            </h2>
            <p className="section-subtitle" style={{ marginTop: '0.75rem' }}>
              {c.text('hardware.drone.description')}
            </p>
          </div>
          <div style={{ maxWidth: '1280px', margin: '0 auto', width: '100%' }}>
            <DroneModel3D />
          </div>
          {droneSpecs.length > 0 && (
            <dl className="drone-specs">
              {droneSpecs.map(([label, value]) => (
                <div key={`${label}-${value}`}>{label && <dt>{label}</dt>}<dd>{value}</dd></div>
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
            <h2 className="section-title">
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
            <h2 className="section-title">
              {c.text('cases.section.heading')}
            </h2>
            <p className="section-subtitle" style={{ marginTop: '0.75rem' }}>
              {c.text('cases.section.subhead')}
            </p>
          </div>
        </div>

        {/* The chosen case studies (two at most), then the tile that always leads to all of them */}
        <div className="cases-grid cases-grid--home">
          {cases.map((study) => (
            <CaseStudyCard
              key={study.id}
              study={study}
              categoryName={study.sector ? getCategoryName(study.sector) : ''}
              readLabel={c.text('cases.section.read')}
            />
          ))}
          <ViewAllCasesTile />
        </div>
      </section>

      {/* ── CTA BANNER ── */}
      <section className="cta-banner-section text-center" id="contact">
        <div className="container">
          <h2 className="cta-banner-title">
            {c.text('wizard.header_title')}
          </h2>
          <p className="section-subtitle" style={{ margin: '0 auto 1.75rem' }}>
            {c.text('home.hero.cta_text')}
          </p>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              {c.text('home.hero.cta_contact')} <span className="nav-arrow">→</span>
            </button>
          </div>
        </div>
      </section>

    </div>
  );
}
