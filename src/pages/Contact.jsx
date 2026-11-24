import React, { useState, useContext, useRef } from 'react';
import { AppContext } from '../context/AppContext';
import { CheckCircle, AlertCircle, ArrowRight, ArrowLeft, Upload, X as XIcon } from 'lucide-react';

const SERVICES_OPTIONS = [
  'UAV Aeromagnetics',
  'Magnetic Field Mapping',
  'Forestry LiDAR',
  'Geological Analytics',
  'Environmental Monitoring',
  'Radiometrics & Thermal',
  'Anomaly Detection',
  'Academic Collaborations',
];

const STEPS = [
  { num: 1, label: 'Contact' },
  { num: 2, label: 'Organization' },
  { num: 3, label: 'Project Scope' },
  { num: 4, label: 'Services & Files' },
];

const TOTAL_STEPS = STEPS.length;

// Accepts example.com, www.example.com or https://example.com/path
const looksLikeDomain = (v) => {
  const host = v.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/^www\./, '').split(/[/?#]/)[0];
  return /^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host);
};

// Stored verbatim with the inquiry as consent evidence.
const MARKETING_CONSENT_TEXT =
  'I would like to receive occasional news and updates from 3XMAG Technologies by email. I can unsubscribe at any time.';

export default function Contact() {
  const { addInquiry } = useContext(AppContext);
  const fileInputRef = useRef(null);

  const [currentStep, setCurrentStep] = useState(1);

  const [formData, setFormData] = useState({
    // Step 1 — Contact
    name: '',
    email: '',
    phone: '',
    preferredContactMethod: '',
    // Step 2 — Organization
    organization: '',
    companyDomain: '',
    jobTitle: '',
    industry: '',
    // Step 3 — Project Scope
    projectLocation: '',
    projectType: '',
    timeline: '',
    budgetRange: '',
    // Step 4 — Services & Files
    servicesOfInterest: [],
    existingDatasetsAvailable: '',
    comments: '',
    marketingConsent: false,
    areaOfInterestFile: null,
  });

  const [errors, setErrors] = useState({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submittedData, setSubmittedData] = useState(null);

  /* ── Handlers ── */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleCheckboxChange = (service) => {
    setFormData((prev) => {
      const list = prev.servicesOfInterest;
      return {
        ...prev,
        servicesOfInterest: list.includes(service)
          ? list.filter((s) => s !== service)
          : [...list, service],
      };
    });
    if (errors.servicesOfInterest) setErrors((prev) => ({ ...prev, servicesOfInterest: '' }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowed = ['.kml', '.kmz', '.pdf', '.zip', '.shp', '.geojson'];
      const ext = '.' + file.name.split('.').pop().toLowerCase();
      if (!allowed.includes(ext)) {
        setErrors((prev) => ({ ...prev, areaOfInterestFile: 'Accepted formats: KML, KMZ, PDF, Shapefile (.zip), GeoJSON' }));
        return;
      }
      setFormData((prev) => ({ ...prev, areaOfInterestFile: file }));
      setErrors((prev) => ({ ...prev, areaOfInterestFile: '' }));
    }
  };

  const removeFile = () => {
    setFormData((prev) => ({ ...prev, areaOfInterestFile: null }));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /* ── Validators ── */
  const validateStep = (step) => {
    const newErrors = {};
    if (step === 1) {
      if (!formData.name.trim()) newErrors.name = 'Your name is required.';
      if (!formData.email.trim()) {
        newErrors.email = 'Email address is required.';
      } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
        newErrors.email = 'Please provide a valid email address.';
      }
      if (!formData.preferredContactMethod) newErrors.preferredContactMethod = 'Preferred contact method is required.';
    }
    if (step === 2) {
      if (!formData.industry) newErrors.industry = 'Industry selection is required.';
      if (formData.companyDomain.trim() && !looksLikeDomain(formData.companyDomain)) {
        newErrors.companyDomain = 'Enter a website domain such as example.com, or leave blank.';
      }
    }
    if (step === 3) {
      if (!formData.projectLocation.trim()) newErrors.projectLocation = 'Project location is required.';
      if (!formData.projectType.trim()) newErrors.projectType = 'Project objective is required.';
      if (!formData.timeline) newErrors.timeline = 'Deployment timeline is required.';
      if (!formData.budgetRange) newErrors.budgetRange = 'Budget range is required.';
    }
    if (step === 4) {
      if (formData.servicesOfInterest.length === 0) newErrors.servicesOfInterest = 'Select at least one service.';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    setSubmitError('');
    if (validateStep(currentStep) && currentStep < TOTAL_STEPS) {
      setCurrentStep((s) => s + 1);
    }
  };

  const handleBack = () => {
    setSubmitError('');
    if (currentStep > 1) setCurrentStep((s) => s - 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (validateStep(4)) {
      setIsSubmitting(true);
      const response = await addInquiry({ ...formData, consentText: MARKETING_CONSENT_TEXT });
      setIsSubmitting(false);
      if (response.success) {
        setIsSubmitted(true);
        setSubmittedData(response.inquiry);
        setFormData({
          name: '', email: '', phone: '', preferredContactMethod: '',
          organization: '', companyDomain: '', jobTitle: '', industry: '',
          projectLocation: '', projectType: '', timeline: '', budgetRange: '',
          servicesOfInterest: [], existingDatasetsAvailable: '', comments: '', marketingConsent: false, areaOfInterestFile: null,
        });
        setCurrentStep(1);
      } else {
        setSubmitError(response.error);
      }
    }
  };

  const progressPct = ((currentStep - 1) / (TOTAL_STEPS - 1)) * 100;

  return (
    <div className="contact-page page-layout">
      {/* Page Header */}
      <section className="page-hero text-center" style={{ paddingBottom: '3rem' }}>
        <div className="container">
          <span className="page-hero-label">Project Intake</span>
          <h1 className="page-hero-title" style={{ margin: '0 auto 1rem' }}>
            Start a Consultation
          </h1>
          <p className="page-hero-subtitle" style={{ margin: '0 auto' }}>
            Submit your project requirements in 4 steps. Your progress is saved as you navigate between steps.
          </p>
        </div>
      </section>

      <section className="content-section">
        <div className="container" style={{ maxWidth: '820px' }}>
          {isSubmitted ? (
            <div className="content-card text-center animate-fade-in" style={{ padding: '3.5rem 2rem' }}>
              <CheckCircle size={56} style={{ color: '#ffffff', margin: '0 auto 1.5rem' }} />
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', textTransform: 'uppercase', color: '#fff', marginBottom: '1rem' }}>
                Inquiry Successfully Logged
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 2rem', lineHeight: 1.7 }}>
                Thank you, <strong>{submittedData?.name}</strong>. Your project inquiry has been saved under ID{' '}
                <strong style={{ color: '#fff' }}>{submittedData?.id}</strong>.{' '}
                We'll review your details and get back to you as soon as possible.
              </p>
              <button onClick={() => setIsSubmitted(false)} className="btn btn-primary">
                Submit Another Inquiry
              </button>
            </div>
          ) : (
            <div className="content-card" style={{ padding: '2.5rem 2.5rem 3rem' }}>

              {/* ── PROGRESS TRACKER ── */}
              <div style={{ marginBottom: '2.5rem' }}>
                {/* Step labels */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                  {STEPS.map((s) => (
                    <button
                      key={s.num}
                      onClick={() => { if (s.num < currentStep) setCurrentStep(s.num); }}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '0.4rem',
                        background: 'none',
                        border: 'none',
                        cursor: s.num < currentStep ? 'pointer' : 'default',
                        padding: 0,
                        flex: 1,
                      }}
                    >
                      {/* Circle */}
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        border: currentStep === s.num
                          ? '2px solid #ffffff'
                          : currentStep > s.num
                            ? '2px solid #ffffff'
                            : '2px solid var(--border-color)',
                        background: currentStep > s.num ? '#ffffff' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        transition: 'all 0.25s ease',
                        flexShrink: 0,
                      }}>
                        {currentStep > s.num ? (
                          <CheckCircle size={16} style={{ color: '#000' }} />
                        ) : (
                          <span style={{
                            fontFamily: 'var(--font-display)',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            color: currentStep === s.num ? '#fff' : 'var(--text-tertiary)',
                          }}>{s.num}</span>
                        )}
                      </div>
                      {/* Label */}
                      <span style={{
                        fontFamily: 'var(--font-display)',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: currentStep === s.num ? '#fff' : currentStep > s.num ? 'var(--text-secondary)' : 'var(--text-tertiary)',
                        transition: 'color 0.25s ease',
                      }}>{s.label}</span>
                    </button>
                  ))}
                </div>

                {/* Progress bar */}
                <div style={{ height: '2px', background: 'var(--border-color)', position: 'relative', borderRadius: '1px' }}>
                  <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    height: '100%',
                    width: `${progressPct}%`,
                    background: '#ffffff',
                    transition: 'width 0.35s ease',
                    borderRadius: '1px',
                  }} />
                </div>
              </div>

              {submitError && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'rgba(255,69,58,0.1)', border: '1px solid var(--danger)', color: '#ff453a', padding: '0.85rem 1rem', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                  <AlertCircle size={16} /><span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit}>

                {/* ── STEP 1: Contact ── */}
                {currentStep === 1 && (
                  <div className="animate-fade-in">
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', textTransform: 'uppercase', color: '#fff', marginBottom: '0.4rem' }}>
                      Contact Information
                    </h3>
                    <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginBottom: '2rem' }}>
                      How should our team reach you?
                    </p>

                    <div className="form-group">
                      <label className="form-label" htmlFor="name">Full Name *</label>
                      <input type="text" id="name" name="name" value={formData.name} onChange={handleInputChange} className="form-input" placeholder="e.g. Dr. Sarah Chen" />
                      {errors.name && <span className="form-error">{errors.name}</span>}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="email">Email Address *</label>
                        <input type="email" id="email" name="email" value={formData.email} onChange={handleInputChange} className="form-input" placeholder="name@company.com" />
                        {errors.email && <span className="form-error">{errors.email}</span>}
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="phone">Phone Number <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span></label>
                        <input type="text" id="phone" name="phone" value={formData.phone} onChange={handleInputChange} className="form-input" placeholder="+1 (555) 000-0000" />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="preferredContactMethod">Preferred Contact Method *</label>
                      <select id="preferredContactMethod" name="preferredContactMethod" value={formData.preferredContactMethod} onChange={handleInputChange} className="form-select">
                        <option value="">Select method</option>
                        <option value="Email">Email</option>
                        <option value="Phone">Phone</option>
                        <option value="Either">Either</option>
                      </select>
                      {errors.preferredContactMethod && <span className="form-error">{errors.preferredContactMethod}</span>}
                    </div>
                  </div>
                )}

                {/* ── STEP 2: Organization ── */}
                {currentStep === 2 && (
                  <div className="animate-fade-in">
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', textTransform: 'uppercase', color: '#fff', marginBottom: '0.4rem' }}>
                      Organization & Sector
                    </h3>
                    <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginBottom: '2rem' }}>
                      Tell us about your organization and the industry you operate in.
                    </p>

                    <div className="form-group">
                      <label className="form-label" htmlFor="organization">Organization / Company <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span></label>
                      <input type="text" id="organization" name="organization" value={formData.organization} onChange={handleInputChange} className="form-input" placeholder="e.g. Aurora Critical Minerals Inc." />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="companyDomain">Company Website <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span></label>
                        <input type="text" id="companyDomain" name="companyDomain" value={formData.companyDomain} onChange={handleInputChange} className="form-input" placeholder="e.g. example.com" />
                        {errors.companyDomain && <span className="form-error">{errors.companyDomain}</span>}
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="jobTitle">Job Title <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span></label>
                        <input type="text" id="jobTitle" name="jobTitle" value={formData.jobTitle} onChange={handleInputChange} className="form-input" placeholder="e.g. Exploration Manager" />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="industry">Industry Sector *</label>
                      <select id="industry" name="industry" value={formData.industry} onChange={handleInputChange} className="form-select">
                        <option value="">Select your sector</option>
                        <option value="Mining & Critical Minerals">Mining & Critical Minerals</option>
                        <option value="Defense / Military / Government">Defense / Military / Government</option>
                        <option value="Environmental & Infrastructure">Environmental & Infrastructure</option>
                        <option value="Forestry & Carbon">Forestry & Carbon</option>
                        <option value="Academic / Research">Academic / Research</option>
                        <option value="Special Collaboration Cases">Special Collaboration Cases</option>
                      </select>
                      {errors.industry && <span className="form-error">{errors.industry}</span>}
                    </div>
                  </div>
                )}

                {/* ── STEP 3: Project Scope ── */}
                {currentStep === 3 && (
                  <div className="animate-fade-in">
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', textTransform: 'uppercase', color: '#fff', marginBottom: '0.4rem' }}>
                      Project Scope
                    </h3>
                    <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginBottom: '2rem' }}>
                      Define your survey area, objectives, and timeline.
                    </p>

                    <div className="form-group">
                      <label className="form-label" htmlFor="projectLocation">Project Location / Coordinates *</label>
                      <input type="text" id="projectLocation" name="projectLocation" value={formData.projectLocation} onChange={handleInputChange} className="form-input" placeholder="e.g. Sudbury Basin, ON — or 46.4917° N, 80.9930° W" />
                      {errors.projectLocation && <span className="form-error">{errors.projectLocation}</span>}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="projectType">Project Type / Objective *</label>
                      <input type="text" id="projectType" name="projectType" value={formData.projectType} onChange={handleInputChange} className="form-input" placeholder="e.g. High-resolution aeromagnetic survey over glacial overburden" />
                      {errors.projectType && <span className="form-error">{errors.projectType}</span>}
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="timeline">Deployment Timeline *</label>
                        <select id="timeline" name="timeline" value={formData.timeline} onChange={handleInputChange} className="form-select">
                          <option value="">Select timeline</option>
                          <option value="Immediate (Within 1 Month)">Immediate (Within 1 Month)</option>
                          <option value="1-3 Months">1–3 Months</option>
                          <option value="3-6 Months">3–6 Months</option>
                          <option value="6-12 Months">6–12 Months</option>
                          <option value="Flexible / Scoping">Flexible / Scoping</option>
                        </select>
                        {errors.timeline && <span className="form-error">{errors.timeline}</span>}
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="budgetRange">Estimated Budget *</label>
                        <select id="budgetRange" name="budgetRange" value={formData.budgetRange} onChange={handleInputChange} className="form-select">
                          <option value="">Select budget</option>
                          <option value="Under $25,000">Under $25,000</option>
                          <option value="$25,000 – $50,000">$25,000 – $50,000</option>
                          <option value="$50,000 – $100,000">$50,000 – $100,000</option>
                          <option value="$100,000 – $250,000">$100,000 – $250,000</option>
                          <option value="$250,000+">$250,000+</option>
                          <option value="TBD / Scoping">TBD / Scoping</option>
                        </select>
                        {errors.budgetRange && <span className="form-error">{errors.budgetRange}</span>}
                      </div>
                    </div>
                  </div>
                )}

                {/* ── STEP 4: Services & Files ── */}
                {currentStep === 4 && (
                  <div className="animate-fade-in">
                    <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.35rem', textTransform: 'uppercase', color: '#fff', marginBottom: '0.4rem' }}>
                      Services & Data
                    </h3>
                    <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', marginBottom: '2rem' }}>
                      Select the services you need and upload your area-of-interest file.
                    </p>

                    {/* Services checkboxes */}
                    <div className="form-group">
                      <label className="form-label">Services of Interest *</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', marginTop: '0.5rem' }}>
                        {SERVICES_OPTIONS.map((srv) => {
                          const checked = formData.servicesOfInterest.includes(srv);
                          return (
                            <div
                              key={srv}
                              onClick={() => handleCheckboxChange(srv)}
                              role="checkbox"
                              aria-checked={checked}
                              tabIndex={0}
                              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); handleCheckboxChange(srv); } }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.6rem',
                                padding: '0.75rem 0.9rem',
                                border: checked ? '1px solid #ffffff' : '1px solid var(--border-color)',
                                background: checked ? 'rgba(255,255,255,0.07)' : 'var(--bg-surface)',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                fontSize: '0.85rem',
                                color: checked ? '#ffffff' : 'var(--text-secondary)',
                                userSelect: 'none',
                              }}
                            >
                              <div style={{ width: '14px', height: '14px', flexShrink: 0, border: checked ? '1px solid #fff' : '1px solid var(--text-tertiary)', background: checked ? '#fff' : 'transparent', transition: 'all 0.15s ease' }} />
                              <span>{srv}</span>
                            </div>
                          );
                        })}
                      </div>
                      {errors.servicesOfInterest && <span className="form-error" style={{ marginTop: '0.5rem' }}>{errors.servicesOfInterest}</span>}
                    </div>

                    {/* Area of Interest File Upload */}
                    <div className="form-group" style={{ marginTop: '1.75rem' }}>
                      <label className="form-label">Area-of-Interest File <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span></label>
                      <p style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem', marginBottom: '0.75rem', lineHeight: 1.6 }}>
                        Upload a KML, KMZ, PDF, Shapefile (.zip), or GeoJSON file to define your project boundary.
                      </p>

                      {formData.areaOfInterestFile ? (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.85rem 1rem',
                          border: '1px solid #ffffff',
                          background: 'rgba(255,255,255,0.05)',
                          fontSize: '0.88rem',
                          color: '#fff',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                            <Upload size={15} style={{ color: 'var(--text-tertiary)' }} />
                            <span>{formData.areaOfInterestFile.name}</span>
                            <span style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>
                              ({(formData.areaOfInterestFile.size / 1024).toFixed(0)} KB)
                            </span>
                          </div>
                          <button type="button" onClick={removeFile} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: '0' }}>
                            <XIcon size={16} />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => fileInputRef.current?.click()}
                          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const files = e.dataTransfer?.files;
                            if (files && files[0]) {
                              handleFileChange({ target: { files: [files[0]] } });
                            }
                          }}
                          style={{
                            border: '1px dashed var(--border-color)',
                            padding: '2rem',
                            textAlign: 'center',
                            cursor: 'pointer',
                            transition: 'border-color 0.15s ease',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.4)'}
                          onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
                        >
                          <Upload size={28} style={{ color: 'var(--text-tertiary)', margin: '0 auto 0.75rem' }} />
                          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '0.25rem' }}>
                            Click to upload your area-of-interest file
                          </p>
                          <p style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>
                            KML · KMZ · PDF · Shapefile (.zip) · GeoJSON
                          </p>
                        </div>
                      )}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".kml,.kmz,.pdf,.zip,.shp,.geojson"
                        onChange={handleFileChange}
                        style={{ display: 'none' }}
                      />
                      {errors.areaOfInterestFile && <span className="form-error" style={{ marginTop: '0.4rem' }}>{errors.areaOfInterestFile}</span>}
                    </div>

                    {/* Existing datasets / notes */}
                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                      <label className="form-label" htmlFor="existingDatasetsAvailable">Existing Datasets / Notes <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span></label>
                      <textarea
                        id="existingDatasetsAvailable"
                        name="existingDatasetsAvailable"
                        value={formData.existingDatasetsAvailable}
                        onChange={handleInputChange}
                        rows="4"
                        className="form-textarea"
                        placeholder="e.g. Regional GeoTIFF elevation models, historical magnetic survey grids, target depth estimates..."
                      />
                    </div>

                    {/* Message */}
                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                      <label className="form-label" htmlFor="comments">Message <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span></label>
                      <textarea
                        id="comments"
                        name="comments"
                        value={formData.comments}
                        onChange={handleInputChange}
                        rows="4"
                        maxLength={4000}
                        className="form-textarea"
                        placeholder="Anything else we should know about your project?"
                      />
                    </div>

                    {/* Marketing consent: separate from the inquiry, unchecked by default */}
                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        <input
                          type="checkbox"
                          name="marketingConsent"
                          checked={formData.marketingConsent}
                          onChange={(e) => setFormData((prev) => ({ ...prev, marketingConsent: e.target.checked }))}
                          style={{ marginTop: '0.3rem' }}
                        />
                        <span>{MARKETING_CONSENT_TEXT}</span>
                      </label>
                      <p style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem', marginTop: '0.4rem' }}>
                        Optional. Submitting this inquiry does not subscribe you to marketing communications.
                      </p>
                    </div>
                  </div>
                )}

                {/* ── Wizard Nav ── */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '2.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
                  {currentStep > 1 ? (
                    <button type="button" onClick={handleBack} className="btn btn-secondary">
                      <ArrowLeft size={14} /> Back
                    </button>
                  ) : <div />}

                  {currentStep < TOTAL_STEPS ? (
                    <button type="button" onClick={handleNext} className="btn btn-primary">
                      Continue <ArrowRight size={14} />
                    </button>
                  ) : (
                    <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                      {isSubmitting ? 'Submitting…' : <> Submit Inquiry <ArrowRight size={14} /> </>}
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
