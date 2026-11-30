import React from 'react';
import InquiryForm from '../components/InquiryForm';
import { TOTAL_STEPS } from '../lib/inquiryForm';
import { useContent } from '../content/useContent';

export default function Contact() {
  const c = useContent();
  const banner = c.image('wizard.banner_photo');

  return (
    <div className="contact-page page-layout" id="contact-page">
      {/* Page Header */}
      <section className="page-hero text-center" style={{ paddingBottom: '3rem' }}>
        <div className="container">
          <span className="page-hero-label">{c.text('wizard.page_label')}</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto 1rem' }}>
            {c.text('wizard.page_title')}
          </h1>
          <p className="page-hero-subtitle" style={{ margin: '0 auto', whiteSpace: 'pre-line' }}>
            {c.text('wizard.subtitle').replace('{steps}', String(TOTAL_STEPS))}
          </p>
        </div>
      </section>

      {banner.src && <img className="wizard-banner" src={banner.src} alt={banner.alt} />}

      <InquiryForm />
    </div>
  );
}
