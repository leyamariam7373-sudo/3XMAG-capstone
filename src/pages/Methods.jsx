import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import { ArrowRight, Check } from 'lucide-react';

// route -> [text key, photo key]
const METHODS = {
  'method-uav-mag': ['mag', 'uav_mag'],
  'method-lidar': ['lidar', 'lidar'],
  'method-radiometrics': ['radiometrics', 'radiometrics'],
};

/** Everything about one survey method, read from the website content. */
function methodData(c, id) {
  const [key, slug] = METHODS[id];
  const k = (name) => c.text(`methods.${key}.${name}`);
  const photo = c.image(`methods.${slug}.photo`);
  return {
    id,
    tag: k('tag'),
    title: k('page_title'),
    overview: k('page_overview'),
    specs: k('specs'),
    useCases: k('use_cases'),
    image: photo.src,
    imageAlt: photo.alt,
    capabilities: [1, 2, 3].map((n) => ({ num: `0${n}`, title: k(`card${n}_title`), desc: k(`card${n}_desc`) })),
    applications: c.lines(`methods.${key}.applications`),
    caseStudy: { title: k('case_title'), challenge: k('case_challenge'), solution: k('case_solution'), results: k('case_results') },
  };
}

export default function Methods() {
  const { navigateTo, selectedMethod, setSelectedMethod } = useContext(AppContext);
  const c = useContent();
  const activeTab = METHODS[selectedMethod] ? selectedMethod : 'method-uav-mag';
  const m = methodData(c, activeTab);

  const handleTabChange = (tabKey) => setSelectedMethod(tabKey);

  return (
    <div className="methods-page page-layout">
      {/* Header */}
      <section className="page-hero text-center" style={{ paddingBottom: '3rem' }}>
        <div className="container">
          <span className="page-hero-label">{c.text('methods.common.label')}</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto 1.5rem' }}>
            {c.text('methods.common.title')}
          </h1>

          {/* Method selector buttons */}
          <div style={{
            display: 'flex',
            justifyContent: 'center',
            gap: '2px',
            background: 'var(--border-color)',
            maxWidth: '720px',
            margin: '2rem auto 0',
          }}>
            {Object.entries(METHODS).map(([id, [key]]) => (
              <button
                key={id}
                onClick={() => handleTabChange(id)}
                style={{
                  flex: 1,
                  padding: '0.85rem 1rem',
                  fontFamily: 'var(--font-display)',
                  fontSize: '1rem',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  border: 'none',
                  cursor: 'pointer',
                  background: activeTab === id ? '#ffffff' : '#0a0a0a',
                  color: activeTab === id ? '#000000' : 'var(--text-tertiary)',
                  transition: 'all 0.15s ease',
                }}
              >
                {c.text(`methods.${key}.tab`)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── METHOD IMAGE — full-bleed below tab bar ── */}
      <div
        key={m.id + '-img'}
        id="method-detail"
        style={{
          width: '100%',
          height: 'clamp(240px, 38vw, 500px)',
          overflow: 'hidden',
          position: 'relative',
        }}
        className="animate-fade-in"
      >
        <img
          src={m.image}
          alt={m.imageAlt}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block', transition: 'opacity 0.3s ease' }}
        />
        {/* Gradient overlay */}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.65) 100%)' }} />
        {/* Tag overlay */}
        <div style={{ position: 'absolute', bottom: '1.75rem', left: '2.5rem', right: '2.5rem', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <div>
            <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: '0.35rem' }}>{m.tag}</span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.4rem, 2.5vw, 2.2rem)', fontWeight: 900, textTransform: 'uppercase', color: '#fff', margin: 0, lineHeight: 1.1 }}>{m.title}</h2>
          </div>
        </div>
      </div>

      {/* Main Detail Section */}
      <section className="content-section">
        <div className="container">

          {/* Overview */}
          <div style={{ marginBottom: '4rem' }}>
            <p style={{
              fontFamily: 'var(--font-body)',
              fontSize: '1.05rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.8,
              maxWidth: '820px',
            }}>
              {m.overview}
            </p>
            {m.specs && <p className="method-extra">{m.specs}</p>}
            {m.useCases && <p className="method-extra">{m.useCases}</p>}
          </div>

          {/* Capabilities Grid */}
          <div style={{ marginBottom: '4rem' }}>
            <span className="section-badge" style={{ marginBottom: '1.5rem', display: 'block' }}>{c.text('methods.common.cards_badge')}</span>
            <div className="content-grid-3">
              {m.capabilities.map((cap) => (
                <div key={cap.num} className="content-card">
                  <div className="content-card-num">{cap.num}</div>
                  <h3 className="content-card-title" style={{ fontSize: '1.25rem' }}>{cap.title}</h3>
                  <p className="content-card-body">{cap.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Applications — split layout with visual accent */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px', marginBottom: '0' }}>
            {/* Applications list */}
            <div className="content-card" style={{ padding: '2.5rem' }}>
              <span className="section-badge" style={{ marginBottom: '1rem', display: 'block' }}>{c.text('methods.common.apps_badge')}</span>
              <h3 className="content-card-title" style={{ fontSize: '1.4rem', marginBottom: '1.5rem' }}>{c.text('methods.common.apps_heading')}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {m.applications.map((app, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                    <Check size={16} style={{ color: 'var(--text-primary)', marginTop: '0.2rem', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.93rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{app}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Image panel */}
            <div style={{ overflow: 'hidden', position: 'relative', minHeight: '320px' }}>
              <img
                src={m.image}
                alt={m.imageAlt}
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', display: 'block', filter: 'brightness(0.75) saturate(1.2)' }}
              />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(0,0,0,0.4) 0%, transparent 60%)' }} />
            </div>
          </div>

        </div>
      </section>

      {/* Standalone Full-Width Case Study Section */}
      {m.caseStudy.title && (
      <section className="content-section" style={{ background: 'var(--bg-dark)', borderTop: '1px solid var(--border-color)' }}>
        <div className="container">
          <div className="section-header">
            <span className="section-badge">{c.text('methods.common.case_badge')}</span>
            <h2 className="section-title">{m.caseStudy.title}</h2>
          </div>

          <div className="content-grid-3">
            <div className="content-card">
              <div className="content-card-num">01 / CHALLENGE</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{c.text('industries.common.challenge_heading')}</h3>
              <p className="content-card-body">{m.caseStudy.challenge}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">02 / SOLUTION</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{c.text('industries.common.solution_heading')}</h3>
              <p className="content-card-body">{m.caseStudy.solution}</p>
            </div>

            <div className="content-card">
              <div className="content-card-num">03 / RESULTS &amp; IMPACT</div>
              <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{c.text('industries.common.results_heading')}</h3>
              <p className="content-card-body" style={{ color: '#ffffff', fontWeight: 500 }}>{m.caseStudy.results}</p>
            </div>
          </div>
        </div>
      </section>

      )}

      {/* Bottom CTA */}
      <section className="cta-banner-section text-center">
        <div className="container">
          <h2 className="cta-banner-title">
            {c.text('wizard.header_title')}
          </h2>
          <div className="cta-banner-actions">
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              {c.text('methods.common.cta')} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
