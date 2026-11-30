import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { useContent } from '../content/useContent';
import { teamOrder } from '../content/siteContentSchema.js';
import { Eye, ArrowRight } from 'lucide-react';

export default function About() {
  const { navigateTo } = useContext(AppContext);
  const c = useContent();

  const teamMembers = teamOrder(c.text('about.team_order')).map((n) => ({
    slot: n,
    name: c.text(`about.team${n}_name`),
    role: c.text(`about.team${n}_role`),
    bio: c.text(`about.team${n}_bio`),
    photo: c.image(`about.team${n}_photo`),
  })).filter((m) => m.name);
  const anyPhoto = teamMembers.some((m) => m.photo.src);
  const initialsOf = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase();
  // "Founder" only fits one person; a heading typed by the editor is left alone
  const savedHeading = c.text('about.team_heading');
  const teamHeading = teamMembers.length > 1 && savedHeading.trim().toLowerCase() === 'founder' ? 'Team' : savedHeading;

  const feature = c.image('about.feature_photo');
  const sensor = c.image('about.sensor_photo');

  return (
    <div className="about-page page-layout" id="about">

      {/* ── OPENING PHOTO with the page title on it ── */}
      <section className="about-hero">
        <img src={feature.src} alt={feature.alt} />
        <div className="about-hero-shade" />
        <div className="container">
          <h1 className="page-hero-title">{c.text('about.title')}</h1>
        </div>
      </section>

      {/* Introduction, then the story and focus beside the sensor photo */}
      <section className="content-section" id="about-story">
        <div className="container">
          <p className="about-lead">{c.text('about.subtitle')}</p>
          <div className="about-story-grid">
            {/* Background card */}
            <div className="content-card">
              <h3 className="content-card-title">{c.text('about.story_heading')}</h3>
              <p className="content-card-body" style={{ whiteSpace: 'pre-line' }}>
                {c.text('about.story')}
              </p>
            </div>

            {/* Mission card */}
            <div className="content-card">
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
            <div style={{ overflow: 'hidden', minHeight: '320px', position: 'relative' }}>
              <img
                src={sensor.src}
                alt={sensor.alt}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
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

      {/* Founder and team: one wide profile per person */}
      <section className="content-section" id="about-team" style={{ background: 'var(--bg-dark)' }}>
        <div className="container">
          <div className="section-header" style={{ marginBottom: '2.5rem' }}>
            <h2 className="section-title">{teamHeading}</h2>
            <p className="section-subtitle" style={{ marginTop: '0.75rem' }}>{c.text('about.team_subtitle')}</p>
          </div>
          {/* one person gets the wide profile; two or more are shown as equal cards */}
          {teamMembers.length === 1 && teamMembers.map((member) => (
            <article className={`about-person${member.photo.src ? '' : ' about-person--text'}`} key={member.slot}>
              {member.photo.src && <img src={member.photo.src} alt={member.photo.alt} />}
              <div>
                <h3>{member.name}</h3>
                <span>{member.role}</span>
                <p>{member.bio}</p>
              </div>
            </article>
          ))}
          {teamMembers.length > 1 && (
            <div className={`about-team-grid${teamMembers.length === 2 || teamMembers.length === 4 ? ' about-team-grid--pairs' : ''}`}>
              {teamMembers.map((member) => (
                <article className="about-member" key={member.slot}>
                  {member.photo.src && <img src={member.photo.src} alt={member.photo.alt} />}
                  {/* initials hold the photo's place so everyone in the row lines up */}
                  {!member.photo.src && anyPhoto && <div className="about-member-blank" aria-hidden="true">{initialsOf(member.name)}</div>}
                  <h3>{member.name}</h3>
                  <span>{member.role}</span>
                  <p>{member.bio}</p>
                </article>
              ))}
            </div>
          )}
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
