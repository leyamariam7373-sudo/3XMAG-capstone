import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import { safeUrl } from '../content/caseStudyModel.js';
import { Award, Eye, Target, BookOpen, ShieldCheck, Cpu, ArrowRight } from 'lucide-react';

export default function About() {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();

  const icons = [Target, ShieldCheck, BookOpen, Award];
  const values = icons.map((Icon, i) => ({
    title: c.text(`about.val${i + 1}_title`),
    desc: c.text(`about.val${i + 1}_desc`),
    icon: <Icon className="val-icon" />,
  }));

  const partnerships = [1, 2, 3].map((n) => ({
    organization: c.text(`about.partner${n}_org`),
    project: c.text(`about.partner${n}_project`),
    summary: c.text(`about.partner${n}_summary`),
    url: safeUrl(c.text(`about.partner${n}_url`)),
  })).filter((p) => p.organization);

  const teamMembers = [1, 2, 3].map((n) => ({
    name: c.text(`about.team${n}_name`),
    role: c.text(`about.team${n}_role`),
    bio: c.text(`about.team${n}_bio`),
    photo: c.image(`about.team${n}_photo`),
  })).filter((m) => m.name);

  const feature = c.image('about.feature_photo');
  const sensor = c.image('about.sensor_photo');
  const banner = c.image('about.banner_photo');

  return (
    <div className="about-page page-layout" id="about">

      {/* Hero */}
      <section className="page-hero text-center">
        <div className="container">
          <span className="page-hero-label">{c.text('about.label')}</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto 1.5rem' }}>
            {c.text('about.title')}
          </h1>
          <p className="page-hero-subtitle" style={{ margin: '0 auto' }}>
            {c.text('about.subtitle')}
          </p>
        </div>
      </section>

      {/* ── FULL-BLEED FIELD IMAGE ── */}
      <div style={{ width: '100%', height: 'clamp(280px, 40vw, 520px)', overflow: 'hidden', position: 'relative' }}>
        <img
          src={feature.src}
          alt={feature.alt}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 40%', display: 'block' }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, rgba(0,0,0,0.2) 0%, rgba(0,0,0,0.55) 100%)' }} />
      </div>

      {/* Mission & Background — with sensor image on right */}
      <section className="content-section" id="about-story">
        <div className="container">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '2px', alignItems: 'stretch' }}>
            {/* Background card */}
            <div className="content-card" style={{ gridColumn: '1 / 2' }}>
              <h3 className="content-card-title">{c.text('about.story_heading')}</h3>
              <p className="content-card-body" style={{ whiteSpace: 'pre-line' }}>
                {c.text('about.story')}
              </p>
            </div>

            {/* Mission card */}
            <div className="content-card" style={{ gridColumn: '2 / 3' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                <Eye size={20} style={{ color: 'var(--text-primary)' }} />
                <h3 className="content-card-title" style={{ margin: 0 }}>{c.text('about.mission_heading')}</h3>
              </div>
              <p className="content-card-body" style={{ fontStyle: 'italic', fontSize: '0.95rem', color: '#fff', marginBottom: '1.5rem' }}>
                {c.text('about.mission')}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {c.lines('about.mission_points').map((text, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    <span style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-body)', fontSize: '0.75rem' }}>0{i + 1}</span>
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Sensor image card */}
            <div style={{ gridColumn: '3 / 4', overflow: 'hidden', minHeight: '320px', position: 'relative' }}>
              <img
                src={sensor.src}
                alt={sensor.alt}
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.6) 0%, transparent 60%)' }} />
              <div style={{ position: 'absolute', bottom: '1.25rem', left: '1.25rem', right: '1.25rem' }}>
                <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.5)' }}>
                  {c.text('about.sensor_caption')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Leadership & Engineering Team */}
      <section className="content-section" id="about-team" style={{ background: 'var(--bg-dark)' }}>
        <div className="container">
          <div className="section-header text-center">
            <span className="section-badge">{c.text('about.team_badge')}</span>
            <h2 className="section-title">{c.text('about.team_heading')}</h2>
            <p className="section-subtitle">{c.text('about.team_subtitle')}</p>
          </div>
          <div className="content-grid-3">
            {teamMembers.map((member, idx) => (
              <div key={idx} className="content-card" style={{ padding: '0', overflow: 'hidden' }}>
                <div style={{ height: '220px', width: '100%', overflow: 'hidden', position: 'relative', background: '#0F172A' }}>
                  <img
                    src={member.photo.src}
                    alt={member.photo.alt}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, transparent 60%)' }} />
                </div>
                <div style={{ padding: '1.5rem' }}>
                  <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 700, color: '#fff', textTransform: 'uppercase', margin: 0 }}>
                    {member.name}
                  </h4>
                  <div style={{ fontSize: '0.78rem', color: 'var(--accent-blue)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0.35rem 0 0.75rem' }}>
                    {member.role}
                  </div>
                  <p className="content-card-body" style={{ fontSize: '0.85rem' }}>
                    {member.bio}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="content-section" id="about-values">
        <div className="container">
          <div className="section-header text-center">
            <span className="section-badge">{c.text('about.values_badge')}</span>
            <h2 className="section-title">{c.text('about.values_heading')}</h2>
          </div>
          <div className="content-grid-2">
            {values.map((val, idx) => (
              <div key={idx} className="content-card">
                <h3 className="content-card-title" style={{ fontSize: '1.15rem' }}>{val.title}</h3>
                <p className="content-card-body">{val.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ATMOSPHERIC BANNER IMAGE ── */}
      <div style={{ width: '100%', height: 'clamp(200px, 28vw, 380px)', overflow: 'hidden', position: 'relative' }}>
        <img
          src={banner.src}
          alt={banner.alt}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 65%', display: 'block', filter: 'brightness(0.6)' }}
        />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.5rem, 3vw, 2.5rem)', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#fff', lineHeight: 1.1, whiteSpace: 'pre-line' }}>
              {c.text('about.banner_text')}
            </p>
          </div>
        </div>
      </div>

      {/* Partnerships */}
      <section className="content-section" id="about-partners">
        <div className="container">
          <div className="section-header">
            <span className="section-badge">{c.text('about.partners_badge')}</span>
            <h2 className="section-title">{c.text('about.partners_heading')}</h2>
            <p className="section-subtitle">{c.text('about.partners_subtitle')}</p>
          </div>
          <div className="content-grid-3">
            {partnerships.map((p, idx) => (
              <div key={idx} className="content-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <Cpu size={16} style={{ color: 'var(--text-tertiary)' }} />
                  <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, color: '#fff', textTransform: 'uppercase' }}>{p.organization}</h4>
                </div>
                <div className="content-card-num" style={{ margin: '0.5rem 0' }}>{p.project}</div>
                <p className="content-card-body">{p.summary}</p>
                {p.url && <a className="service-cta" href={p.url} target="_blank" rel="noopener noreferrer">Read the article →</a>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-banner-section text-center">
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
