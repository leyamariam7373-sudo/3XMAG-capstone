import React, { useState, useContext, useRef, useEffect } from 'react';
import { AppContext } from '../context/AppContext';
import { CheckCircle, AlertCircle, ArrowRight, ArrowLeft, Upload, X as XIcon, FileText } from 'lucide-react';
import {
  STEPS, TOTAL_STEPS, FILE_RULES, emptyForm, validateStep, firstInvalidStep, addFiles, removeFile,
  formatBytes, DRAFT_KEY, serializeDraft, restoreDraft,
} from '../lib/inquiryForm';
import { useContent } from '../content/useContent';

const SERVICES_OPTIONS = [
  'UAV magnetometry',
  'Survey design and feasibility',
  'Geophysical processing and GIS',
  'Technical interpretation',
  'Complementary methods',
  'Research and development',
];

// Stored verbatim with the inquiry as consent evidence.
const MARKETING_CONSENT_TEXT =
  'I would like to receive occasional news and updates from 3XMAG Technologies by email. I can unsubscribe at any time.';

const optional = <span style={{ color: 'var(--text-tertiary)' }}>(Optional)</span>;
const twoCol = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' };
const stepTitle = { fontFamily: 'var(--font-display)', fontSize: '1.35rem', textTransform: 'uppercase', color: '#fff', marginBottom: '0.4rem', outline: 'none' };
const stepBlurb = { color: 'var(--text-tertiary)', fontSize: '0.85rem', marginBottom: '2rem' };

const readDraft = () => {
  try { return restoreDraft(window.localStorage.getItem(DRAFT_KEY)); } catch { return null; }
};
const clearDraft = () => {
  try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable: nothing to clear */ }
};

export default function InquiryForm() {
  const { addInquiry } = useContext(AppContext);
  const c = useContent();
  const fileInputRef = useRef(null);
  const headingRef = useRef(null);
  const cardRef = useRef(null);
  const firstRender = useRef(true);

  // A saved draft (typed answers + current step) is restored after a refresh; files and consent never are.
  const [initialDraft] = useState(readDraft);
  const [currentStep, setCurrentStep] = useState(initialDraft ? initialDraft.step : 1);
  const [maxStepReached, setMaxStepReached] = useState(initialDraft ? initialDraft.step : 1);
  const [formData, setFormData] = useState(() => (initialDraft ? { ...emptyForm(), ...initialDraft.data } : emptyForm()));
  const [draftNotice, setDraftNotice] = useState(Boolean(initialDraft));

  const [errors, setErrors] = useState({});
  const [fileMessages, setFileMessages] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null); // { done, total } while files upload
  const [submitError, setSubmitError] = useState('');
  const [submittedData, setSubmittedData] = useState(null);
  const [draftSaved, setDraftSaved] = useState(false);

  // Autosave the draft shortly after the visitor stops typing.
  useEffect(() => {
    if (isSubmitted) return undefined;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(DRAFT_KEY, serializeDraft(formData, currentStep));
        setDraftSaved(true);
      } catch { /* private mode or storage full: the form still works, just without a saved draft */ }
    }, 400);
    return () => clearTimeout(timer);
  }, [formData, currentStep, isSubmitted]);

  // Move focus to the new step's heading so keyboard and screen-reader users know the step changed.
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (cardRef.current) cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (headingRef.current) headingRef.current.focus({ preventScroll: true });
  }, [currentStep]);

  /* ── Handlers ── */
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleServiceToggle = (service) => {
    setFormData((prev) => {
      const list = prev.servicesOfInterest;
      return { ...prev, servicesOfInterest: list.includes(service) ? list.filter((s) => s !== service) : [...list, service] };
    });
    if (errors.servicesOfInterest) setErrors((prev) => ({ ...prev, servicesOfInterest: '' }));
  };

  const handleFiles = (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    const { files, errors: problems } = addFiles(formData.areaOfInterestFiles, incoming);
    setFileMessages(problems);
    setFormData((prev) => ({ ...prev, areaOfInterestFiles: files }));
  };

  const handleRemoveFile = (index) => {
    setFileMessages([]);
    setFormData((prev) => ({ ...prev, areaOfInterestFiles: removeFile(prev.areaOfInterestFiles, index) }));
  };

  const goToStep = (n) => {
    setSubmitError('');
    setCurrentStep(n);
    setMaxStepReached((m) => Math.max(m, n));
  };

  const handleNext = () => {
    setSubmitError('');
    const found = validateStep(currentStep, formData);
    setErrors(found);
    if (Object.keys(found).length === 0 && currentStep < TOTAL_STEPS) goToStep(currentStep + 1);
  };

  const handleBack = () => {
    setSubmitError('');
    setErrors({});
    if (currentStep > 1) setCurrentStep((s) => s - 1); // nothing is cleared: answers live in formData
  };

  const startOver = () => {
    clearDraft();
    setFormData(emptyForm());
    setErrors({});
    setFileMessages([]);
    setSubmitError('');
    setDraftNotice(false);
    setDraftSaved(false);
    setMaxStepReached(1);
    setCurrentStep(1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    // Pressing Enter on steps 1 or 2 must move forward, never submit half a form.
    if (currentStep < TOTAL_STEPS) { handleNext(); return; }

    const bad = firstInvalidStep(formData);
    if (bad) {
      setErrors(bad.errors);
      setSubmitError('Please complete the highlighted fields before submitting.');
      goToStep(bad.step);
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(null);
    const response = await addInquiry(
      { ...formData, consentText: MARKETING_CONSENT_TEXT },
      { onProgress: setUploadProgress },
    );
    setIsSubmitting(false);
    setUploadProgress(null);

    if (response.success) {
      clearDraft();
      setSubmittedData({ ...response.inquiry, fileCount: formData.areaOfInterestFiles.length });
      setIsSubmitted(true);
      setFormData(emptyForm());
      setDraftNotice(false);
      setDraftSaved(false);
      setMaxStepReached(1);
      setCurrentStep(1);
    } else {
      setSubmitError(response.error);
    }
  };

  const progressPct = ((currentStep - 1) / (TOTAL_STEPS - 1)) * 100;
  // Step headings and instructions are editable in the content manager.
  const stepMeta = {
    ...STEPS[currentStep - 1],
    title: c.text(`wizard.step${currentStep}_title`),
    blurb: c.text(`wizard.step${currentStep}_blurb`),
  };

  return (
      <section className="content-section">
        <div className="container" style={{ maxWidth: '820px' }}>
          {isSubmitted ? (
            <div className="content-card text-center animate-fade-in" style={{ padding: '3.5rem 2rem' }} role="status">
              <CheckCircle size={56} style={{ color: '#ffffff', margin: '0 auto 1.5rem' }} />
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem', textTransform: 'uppercase', color: '#fff', marginBottom: '1rem' }}>
                {c.text('wizard.success_title')}
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', maxWidth: '520px', margin: '0 auto 1.25rem', lineHeight: 1.7 }}>
                Thank you, <strong>{submittedData?.name}</strong>. {c.text('wizard.success_message')}
                {submittedData?.fileCount ? ` We received ${submittedData.fileCount} file${submittedData.fileCount === 1 ? '' : 's'}.` : ''}
              </p>
              <p style={{ color: 'var(--text-tertiary)', fontSize: '0.85rem', margin: '0 auto 2rem' }}>
                Your reference: <strong style={{ color: '#fff', letterSpacing: '0.04em' }}>{submittedData?.reference}</strong>
                <br />Quote it if you contact us about this request.
              </p>
              <button onClick={() => setIsSubmitted(false)} className="btn btn-primary">
                Submit Another Inquiry
              </button>
            </div>
          ) : (
            <div className="content-card" style={{ padding: '2.5rem 2.5rem 3rem' }} ref={cardRef}>

              {/* ── PROGRESS TRACKER ── */}
              <div style={{ marginBottom: '2.5rem' }}>
                <p aria-live="polite" style={{ margin: '0 0 1rem', fontFamily: 'var(--font-display)', fontSize: '0.75rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                  Step {currentStep} of {TOTAL_STEPS} <span style={{ color: 'var(--text-tertiary)' }}>·</span> {stepMeta.label}
                </p>

                <ol style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', listStyle: 'none', padding: 0, gap: '0.5rem' }}>
                  {STEPS.map((s) => {
                    const isCurrent = currentStep === s.num;
                    const reachable = s.num <= maxStepReached;
                    const complete = !isCurrent && reachable && Object.keys(validateStep(s.num, formData)).length === 0;
                    return (
                      <li key={s.num} style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
                        <button
                          type="button"
                          onClick={() => reachable && !isCurrent && goToStep(s.num)}
                          disabled={!reachable}
                          aria-current={isCurrent ? 'step' : undefined}
                          aria-label={`Step ${s.num}: ${s.label}${complete ? ' (complete)' : ''}${reachable && !isCurrent ? ', go to this step' : ''}`}
                          style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none',
                            cursor: reachable && !isCurrent ? 'pointer' : 'default', padding: 0, opacity: reachable ? 1 : 0.65,
                          }}
                        >
                          <div style={{
                            width: '32px', height: '32px', borderRadius: '50%',
                            border: isCurrent || complete ? '2px solid #ffffff' : '2px solid var(--border-color)',
                            background: complete ? '#ffffff' : isCurrent ? 'rgba(255,255,255,0.12)' : 'transparent',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.25s ease', flexShrink: 0,
                          }}>
                            {complete ? (
                              <CheckCircle size={16} style={{ color: '#000' }} />
                            ) : (
                              <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.8rem', fontWeight: 700, color: isCurrent ? '#fff' : 'var(--text-tertiary)' }}>{s.num}</span>
                            )}
                          </div>
                          <span style={{
                            fontFamily: 'var(--font-display)', fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
                            color: isCurrent ? '#fff' : complete ? 'var(--text-secondary)' : 'var(--text-tertiary)', transition: 'color 0.25s ease',
                          }}>{s.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div
                  role="progressbar" aria-valuemin={1} aria-valuemax={TOTAL_STEPS} aria-valuenow={currentStep}
                  aria-valuetext={`Step ${currentStep} of ${TOTAL_STEPS}: ${stepMeta.label}`}
                  style={{ height: '3px', background: 'var(--border-color)', position: 'relative', borderRadius: '2px' }}
                >
                  <div style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: `${progressPct}%`, background: '#ffffff', transition: 'width 0.35s ease', borderRadius: '2px' }} />
                </div>
              </div>

              {draftNotice && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.04)', padding: '0.75rem 1rem', marginBottom: '1.5rem', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  <span>We restored the answers you saved on this device. Files and the marketing choice are not saved, so please add them again if needed.</span>
                  <button type="button" onClick={startOver} className="btn btn-secondary" style={{ padding: '0.35rem 0.8rem', fontSize: '0.72rem' }}>Start over</button>
                </div>
              )}

              {submitError && (
                <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'rgba(255,69,58,0.1)', border: '1px solid var(--danger)', color: '#ff453a', padding: '0.85rem 1rem', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
                  <AlertCircle size={16} /><span>{submitError}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>

                {/* ── STEP 1: Contact ── */}
                {currentStep === 1 && (
                  <div className="animate-fade-in">
                    <h3 ref={headingRef} tabIndex={-1} style={stepTitle}>{stepMeta.title}</h3>
                    <p style={stepBlurb}>{stepMeta.blurb}</p>

                    <div className="form-group">
                      <label className="form-label" htmlFor="name">Full Name *</label>
                      <input type="text" id="name" name="name" maxLength={200} autoComplete="name" value={formData.name} onChange={handleInputChange} className="form-input" placeholder="Your name" />
                      {errors.name && <span className="form-error">{errors.name}</span>}
                    </div>

                    <div style={twoCol}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="email">Email Address *</label>
                        <input type="email" id="email" name="email" maxLength={254} autoComplete="email" value={formData.email} onChange={handleInputChange} className="form-input" placeholder="name@company.com" />
                        {errors.email && <span className="form-error">{errors.email}</span>}
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="phone">Phone Number {optional}</label>
                        <input type="tel" id="phone" name="phone" maxLength={50} autoComplete="tel" value={formData.phone} onChange={handleInputChange} className="form-input" placeholder="+1 (555) 000-0000" />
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
                    <h3 ref={headingRef} tabIndex={-1} style={stepTitle}>{stepMeta.title}</h3>
                    <p style={stepBlurb}>{stepMeta.blurb}</p>

                    <div className="form-group">
                      <label className="form-label" htmlFor="organization">Organization / Company {optional}</label>
                      <input type="text" id="organization" name="organization" maxLength={200} autoComplete="organization" value={formData.organization} onChange={handleInputChange} className="form-input" placeholder="Your organisation" />
                    </div>

                    <div style={twoCol}>
                      <div className="form-group">
                        <label className="form-label" htmlFor="companyDomain">Company Website {optional}</label>
                        <input type="text" id="companyDomain" name="companyDomain" maxLength={253} value={formData.companyDomain} onChange={handleInputChange} className="form-input" placeholder="e.g. example.com" />
                        {errors.companyDomain && <span className="form-error">{errors.companyDomain}</span>}
                      </div>
                      <div className="form-group">
                        <label className="form-label" htmlFor="jobTitle">Job Title {optional}</label>
                        <input type="text" id="jobTitle" name="jobTitle" maxLength={200} autoComplete="organization-title" value={formData.jobTitle} onChange={handleInputChange} className="form-input" placeholder="e.g. Exploration Manager" />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="industry">Industry Sector *</label>
                      <select id="industry" name="industry" value={formData.industry} onChange={handleInputChange} className="form-select">
                        <option value="">Select your sector</option>
                        <option value="Mining & Energy">Mining & Energy</option>
                        <option value="Defence">Defence</option>
                        <option value="Environmental Monitoring">Environmental Monitoring</option>
                        <option value="Cross-sector or research enquiry">Cross-sector or research enquiry</option>
                      </select>
                      {errors.industry && <span className="form-error">{errors.industry}</span>}
                    </div>
                  </div>
                )}

                {/* ── STEP 3: Project Scope (with the file dropbox) ── */}
                {currentStep === 3 && (
                  <div className="animate-fade-in">
                    <h3 ref={headingRef} tabIndex={-1} style={stepTitle}>{stepMeta.title}</h3>
                    <p style={stepBlurb}>{stepMeta.blurb}</p>

                    <div className="form-group">
                      <label className="form-label" htmlFor="projectLocation">Project Location *</label>
                      <input type="text" id="projectLocation" name="projectLocation" value={formData.projectLocation} onChange={handleInputChange} className="form-input" placeholder="Country and region are enough to begin" />
                      {errors.projectLocation && <span className="form-error">{errors.projectLocation}</span>}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="projectType">Project Type / Objective *</label>
                      <input type="text" id="projectType" name="projectType" value={formData.projectType} onChange={handleInputChange} className="form-input" placeholder="What decision should the investigation support?" />
                      {errors.projectType && <span className="form-error">{errors.projectType}</span>}
                    </div>

                    <div style={twoCol}>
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

                    {/* Area-of-interest file dropbox: one .kmz, .kml or .zip */}
                    <div className="form-group" style={{ marginTop: '1.75rem' }}>
                      <span className="form-label" id="aoi-label">Area-of-Interest File {optional}</span>
                      <p id="aoi-help" style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem', margin: '0 0 0.75rem', lineHeight: 1.6 }}>
                        This is how most clients define a project. Drop your boundary file here: a <strong style={{ color: 'var(--text-secondary)' }}>KMZ</strong>,{' '}
                        a <strong style={{ color: 'var(--text-secondary)' }}>KML</strong> or a <strong style={{ color: 'var(--text-secondary)' }}>ZIP</strong>.
                        A shapefile has several parts, so zip them together into one ZIP file.
                      </p>

                      <div
                        role="button"
                        tabIndex={0}
                        aria-labelledby="aoi-label"
                        aria-describedby="aoi-help"
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInputRef.current?.click(); } }}
                        onDragEnter={(e) => { e.preventDefault(); setDragActive(true); }}
                        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDragActive(true); }}
                        onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }}
                        onDrop={(e) => { e.preventDefault(); setDragActive(false); handleFiles(e.dataTransfer?.files); }}
                        style={{
                          border: dragActive ? '1px solid #ffffff' : '1px dashed var(--border-color)',
                          background: dragActive ? 'rgba(255,255,255,0.07)' : 'transparent',
                          padding: '2rem', textAlign: 'center', cursor: 'pointer', transition: 'all 0.15s ease',
                        }}
                      >
                        <Upload size={28} style={{ color: 'var(--text-tertiary)', margin: '0 auto 0.75rem' }} />
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '0.25rem' }}>
                          {dragActive
                            ? 'Drop to add your file'
                            : <>Drag and drop your file here, or <strong style={{ color: '#fff', textDecoration: 'underline' }}>browse</strong></>}
                        </p>
                        <p style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>
                          KMZ · KML · ZIP — one file, up to {formatBytes(FILE_RULES.maxBytes)}
                        </p>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept={FILE_RULES.extensions.join(',')}
                        onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
                        style={{ display: 'none' }}
                        tabIndex={-1}
                        aria-hidden="true"
                      />

                      {fileMessages.length > 0 && (
                        <ul role="alert" style={{ listStyle: 'none', padding: 0, margin: '0.75rem 0 0' }}>
                          {fileMessages.map((m) => <li key={m} className="form-error" style={{ marginBottom: '0.25rem' }}>{m}</li>)}
                        </ul>
                      )}

                      {formData.areaOfInterestFiles.length > 0 && (
                        <ul aria-label="Your file" style={{ listStyle: 'none', padding: 0, margin: '0.9rem 0 0', display: 'grid', gap: '0.4rem' }}>
                          {formData.areaOfInterestFiles.map((f, i) => (
                            <li key={`${f.name}-${f.size}`} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.6rem 0.9rem', border: '1px solid var(--border-color)', background: 'rgba(255,255,255,0.04)', fontSize: '0.85rem', color: '#fff' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                                <FileText size={15} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
                                <span style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem', flexShrink: 0 }}>{formatBytes(f.size)}</span>
                              </span>
                              <button type="button" onClick={() => handleRemoveFile(i)} aria-label={`Remove ${f.name}`} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-tertiary)', padding: 0, display: 'flex' }}>
                                <XIcon size={16} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}

                {/* ── STEP 4: Requirements ── */}
                {currentStep === 4 && (
                  <div className="animate-fade-in">
                    <h3 ref={headingRef} tabIndex={-1} style={stepTitle}>{stepMeta.title}</h3>
                    <p style={stepBlurb}>{stepMeta.blurb}</p>

                    <div className="form-group">
                      <span className="form-label" id="services-label">Services of Interest *</span>
                      <div role="group" aria-labelledby="services-label" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.5rem', marginTop: '0.5rem' }}>
                        {SERVICES_OPTIONS.map((srv) => {
                          const checked = formData.servicesOfInterest.includes(srv);
                          return (
                            <div
                              key={srv}
                              onClick={() => handleServiceToggle(srv)}
                              role="checkbox"
                              aria-checked={checked}
                              tabIndex={0}
                              onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); handleServiceToggle(srv); } }}
                              style={{
                                display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.75rem 0.9rem',
                                border: checked ? '1px solid #ffffff' : '1px solid var(--border-color)',
                                background: checked ? 'rgba(255,255,255,0.07)' : 'var(--bg-surface)',
                                cursor: 'pointer', transition: 'all 0.15s ease', fontSize: '0.85rem',
                                color: checked ? '#ffffff' : 'var(--text-secondary)', userSelect: 'none',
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

                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                      <label className="form-label" htmlFor="existingDatasetsAvailable">Existing Datasets Available {optional}</label>
                      <textarea
                        id="existingDatasetsAvailable" name="existingDatasetsAvailable" value={formData.existingDatasetsAvailable}
                        onChange={handleInputChange} rows="4" maxLength={10000} className="form-textarea"
                        placeholder="e.g. geological maps, previous survey grids, elevation data"
                      />
                    </div>

                </div>
                )}

                {/* ── STEP 5: Additional Information ── */}
                {currentStep === 5 && (
                  <div className="animate-fade-in">
                    <h3 ref={headingRef} tabIndex={-1} style={stepTitle}>{stepMeta.title}</h3>
                    <p style={stepBlurb}>{stepMeta.blurb}</p>

                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                      <label className="form-label" htmlFor="comments">Message {optional}</label>
                      <textarea
                        id="comments" name="comments" value={formData.comments} onChange={handleInputChange}
                        rows="4" maxLength={4000} className="form-textarea" placeholder="Anything else we should know about your project?"
                      />
                    </div>

                    {/* Marketing consent: separate from the inquiry, unchecked by default */}
                    <div className="form-group" style={{ marginTop: '1.5rem' }}>
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.7rem', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        <input
                          type="checkbox" name="marketingConsent" checked={formData.marketingConsent}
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
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginTop: '2.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
                  {currentStep > 1 ? (
                    <button type="button" onClick={handleBack} className="btn btn-secondary" disabled={isSubmitting}>
                      <ArrowLeft size={14} /> Back
                    </button>
                  ) : <div />}

                  <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)' }} aria-live="polite">
                    {draftSaved ? 'Draft saved on this device' : ''}
                  </span>

                  {currentStep < TOTAL_STEPS ? (
                    <button type="button" onClick={handleNext} className="btn btn-primary">
                      Continue <ArrowRight size={14} />
                    </button>
                  ) : (
                    <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                      {isSubmitting
                        ? (uploadProgress ? `Uploading files (${uploadProgress.done} of ${uploadProgress.total})…` : 'Submitting…')
                        : <> Submit Inquiry <ArrowRight size={14} /> </>}
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>
      </section>
  );
}
