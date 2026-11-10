import React, { useState, useRef, useEffect } from 'react';
import { usePortalMockState } from '../../context/PortalMockStateContext';
import { 
  FileText, 
  Cpu, 
  Layers, 
  BookOpen, 
  MapPin, 
  HelpCircle, 
  Globe, 
  Send, 
  History, 
  Monitor, 
  Smartphone, 
  CheckCircle2, 
  X,
  Compass,
  FolderKanban,
  UploadCloud,
  Users,
  Image as ImageIcon
} from 'lucide-react';

/**
 * Unified Image Field Component (Exact Specification)
 * Displays thumbnail, upload button with hidden file input, and SEO alt text.
 */
function ImageField({ 
  label, 
  section, 
  imageKey, 
  currentImageUrl, 
  altText, 
  onImageUpload, 
  onAltChange 
}) {
  const fileInputRef = useRef(null);

  return (
    <div className="space-y-2" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <label 
        className="block text-xs font-semibold text-zinc-700" 
        style={{ fontSize: '0.78rem', fontWeight: 600, color: '#334155' }}
      >
        {label}
      </label>
      <div 
        className="flex items-center gap-4 p-3 bg-zinc-50 border border-zinc-200 rounded-xl"
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '14px', 
          padding: '12px', 
          background: '#F8FAFC', 
          border: '1px solid #E2E8F0', 
          borderRadius: '12px' 
        }}
      >
        {/* Current Photo Thumbnail */}
        <div 
          onClick={() => fileInputRef.current?.click()}
          title="Click to replace photo with File Explorer"
          style={{ position: 'relative', width: '96px', height: '64px', flexShrink: 0, borderRadius: '8px', overflow: 'hidden', background: '#0F172A', border: '1px solid #CBD5E1', cursor: 'pointer' }}
        >
          <img 
            src={currentImageUrl || '/hero-bg.png'} 
            alt={altText || 'Preview'} 
            className="w-24 h-16 object-cover rounded-lg border border-zinc-200 shadow-xs hover:opacity-90 transition-opacity" 
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={(e) => {
              e.currentTarget.src = '/hero-bg.png';
            }}
          />
        </div>

        <div className="flex-1 space-y-1.5" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}>
          <div className="flex items-center gap-2" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <label 
              className="cursor-pointer px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg shadow-xs transition-colors"
              style={{ 
                cursor: 'pointer', 
                padding: '6px 12px', 
                fontSize: '0.75rem', 
                fontWeight: 600, 
                background: '#FFFFFF', 
                border: '1px solid #CBD5E1', 
                borderRadius: '8px', 
                boxShadow: '0 1px 2px rgba(0,0,0,0.03)', 
                display: 'inline-flex', 
                alignItems: 'center', 
                gap: '6px', 
                color: '#1E293B' 
              }}
            >
              <UploadCloud size={13} />
              Upload New Photo
              <input 
                ref={fileInputRef}
                type="file" 
                accept="image/*" 
                className="hidden" 
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImageUpload(file, section, imageKey);
                  }
                }} 
              />
            </label>
            <span className="text-[11px] text-zinc-400" style={{ fontSize: '0.7rem', color: '#94A3B8' }}>
              JPG, PNG, WebP up to 5MB
            </span>
          </div>

          <input
            type="text"
            placeholder="Image Alt Text (SEO)..."
            value={altText || ''}
            onChange={(e) => onAltChange(section, imageKey, e.target.value)}
            className="w-full px-2.5 py-1 text-xs rounded-md border border-zinc-200 bg-white"
            style={{ 
              width: '100%', 
              padding: '6px 10px', 
              fontSize: '0.74rem', 
              borderRadius: '6px', 
              border: '1px solid #CBD5E1', 
              background: '#FFFFFF', 
              boxSizing: 'border-box' 
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default function WebsiteContentView() {
  const { 
    siteContent, 
    updateContentDraft, 
    publishAllContent, 
    seoSettings, 
    updateSeo, 
    auditLogs 
  } = usePortalMockState();

  // Active section in Left Menu
  const [activeSection, setActiveSection] = useState('hero');

  // Sub-tabs for sections with multiple sub-items
  const [methodsSubTab, setMethodsSubTab] = useState('uav_mag'); // 'uav_mag' | 'lidar' | 'radiometrics'
  const [industriesSubTab, setIndustriesSubTab] = useState('mining'); // 'mining' | 'defense' | 'env' | 'collab'
  const [casesSubTab, setCasesSubTab] = useState('cs1'); // 'cs1' | 'cs2' | 'cs3'
  const [aboutSubTab, setAboutSubTab] = useState('story'); // 'story' | 'values' | 'team'

  // Viewport mode: 'desktop' | 'mobile'
  const [viewportMode, setViewportMode] = useState('desktop');

  // History drawer and feedback toasts
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const iframeRef = useRef(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3500);
  };

  // Safe draft reader
  const getDraft = (sec, key, fallback = '') => {
    return siteContent[sec]?.[key]?.draft ?? fallback;
  };

  const getAlt = (sec, key, fallback = '') => {
    return siteContent[sec]?.[key]?.alt ?? fallback;
  };

  // Count unpublished drafts
  let unpublishedCount = 0;
  Object.keys(siteContent).forEach(sec => {
    Object.keys(siteContent[sec] || {}).forEach(k => {
      if (siteContent[sec][k].draft !== siteContent[sec][k].published) {
        unpublishedCount++;
      }
    });
  });

  // Post updated draft to real website iframe live
  const handleDraftChange = (sec, key, value) => {
    updateContentDraft(sec, key, value);
    if (iframeRef.current && iframeRef.current.contentWindow) {
      const updated = {
        ...siteContent,
        [sec]: {
          ...(siteContent[sec] || {}),
          [key]: {
            ...(siteContent[sec]?.[key] || {}),
            draft: value,
          }
        }
      };
      iframeRef.current.contentWindow.postMessage({
        type: '3XMAG_CMS_PREVIEW_UPDATE',
        payload: updated
      }, '*');
    }
  };

  // Handle Image Upload with immediate DataURL generation and preview postMessage
  const handleImageUpload = (file, sec, key) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const dataUrl = uploadEvent.target.result;
      handleDraftChange(sec, key, dataUrl);
      showToast(`Uploaded new photo for ${siteContent[sec]?.[key]?.label || key}`);
    };
    reader.readAsDataURL(file);
  };

  // Handle Image SEO Alt Text changes
  const handleAltChange = (sec, key, altText) => {
    const currentDraft = getDraft(sec, key);
    updateContentDraft(sec, key, currentDraft, altText);
    if (iframeRef.current && iframeRef.current.contentWindow) {
      const updated = {
        ...siteContent,
        [sec]: {
          ...(siteContent[sec] || {}),
          [key]: {
            ...(siteContent[sec]?.[key] || {}),
            draft: currentDraft,
            alt: altText,
          }
        }
      };
      iframeRef.current.contentWindow.postMessage({
        type: '3XMAG_CMS_PREVIEW_UPDATE',
        payload: updated
      }, '*');
    }
  };

  const menuItems = [
    { id: 'hero', label: 'Home / Hero', icon: FileText, route: 'home', sectionId: 'hero' },
    { id: 'about', label: 'About Us', icon: BookOpen, route: 'about', sectionId: 'about' },
    { id: 'methods', label: 'Survey Methods & Capabilities', icon: Layers, route: 'home', sectionId: 'methods' },
    { id: 'industries', label: 'Industries & Solutions', icon: Compass, route: 'home', sectionId: 'industries' },
    { id: 'hardware', label: 'Drone Hardware (3XMAG-X6)', icon: Cpu, route: 'home', sectionId: 'drone' },
    { id: 'cases', label: 'Case Studies', icon: FolderKanban, route: 'home', sectionId: 'cases' },
    { id: 'map', label: 'Operations Map Copy', icon: MapPin, route: 'home', sectionId: 'map' },
    { id: 'wizard', label: 'Consultation Wizard Copy', icon: HelpCircle, route: 'home', sectionId: 'contact' },
    { id: 'footer_seo', label: 'Footer & Global', icon: Globe, route: 'home', sectionId: 'footer' },
  ];

  // Navigate and scroll real website inside iframe to corresponding page/section
  const handleSelectSection = (secId) => {
    setActiveSection(secId);
    const item = menuItems.find(m => m.id === secId) || menuItems[0];
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({
        type: '3XMAG_CMS_NAVIGATE',
        route: item.route,
        sectionId: item.sectionId
      }, '*');
    }
  };

  // Handshake listener for preview iframe
  useEffect(() => {
    const onMsg = (e) => {
      if (e.data?.type === '3XMAG_PREVIEW_READY') {
        if (iframeRef.current && iframeRef.current.contentWindow) {
          iframeRef.current.contentWindow.postMessage({
            type: '3XMAG_CMS_PREVIEW_UPDATE',
            payload: siteContent
          }, '*');
          handleSelectSection(activeSection);
        }
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [siteContent, activeSection]);

  const handleIframeLoad = () => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({
        type: '3XMAG_CMS_PREVIEW_UPDATE',
        payload: siteContent
      }, '*');
      handleSelectSection(activeSection);
    }
  };

  const handlePublishAll = () => {
    const count = publishAllContent();
    if (count > 0) {
      showToast(`Published ${count} content revisions live to the public website.`);
    } else {
      showToast('All drafts are already published and up to date.');
    }
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage({
        type: '3XMAG_CMS_PREVIEW_UPDATE',
        payload: siteContent
      }, '*');
    }
  };

  return (
    <div>
      {/* Top Header */}
      <div className="portal-page-header">
        <div>
          <h1>Website Content Management</h1>
          <p className="portal-page-subtitle">
            Section-by-section visual CMS with text fields and real-time photo replacement
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {unpublishedCount > 0 ? (
            <span className="p-badge p-badge-amber">
              <span className="p-badge-dot" /> {unpublishedCount} Unpublished changes
            </span>
          ) : (
            <span className="p-badge p-badge-green">
              <span className="p-badge-dot" /> Live Synced
            </span>
          )}

          <button
            onClick={() => setHistoryDrawerOpen(true)}
            className="p-btn p-btn-secondary"
            title="Version History & Revisions"
          >
            <History size={14} /> Version History
          </button>

          <button onClick={handlePublishAll} className="p-btn p-btn-primary">
            <Send size={14} /> Publish Changes Live
          </button>
        </div>
      </div>

      {toastMessage && (
        <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#047857', padding: '10px 16px', borderRadius: '8px', marginBottom: '16px', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          <CheckCircle2 size={16} color="#059669" /> {toastMessage}
        </div>
      )}

      {/* 3-Tier CMS Architecture Container */}
      <div style={{ display: 'grid', gridTemplateColumns: '250px 460px 1fr', gap: '16px', height: 'calc(100vh - 180px)', minHeight: '680px' }}>
        
        {/* ========================================================
            COLUMN 1: Section Navigation Menu
           ======================================================== */}
        <div className="p-card" style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto' }}>
          <div style={{ padding: '6px 10px 10px', borderBottom: '1px solid #F1F5F9', marginBottom: '4px' }}>
            <span style={{ fontSize: '0.72rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94A3B8' }}>
              Site Sections &amp; Media
            </span>
          </div>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectSection(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid transparent',
                  background: isActive ? '#18181B' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#475569',
                  fontWeight: isActive ? 600 : 500,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease',
                  width: '100%'
                }}
              >
                <Icon size={15} color={isActive ? '#FFFFFF' : '#64748B'} />
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* ========================================================
            COLUMN 2: Active Section Form (Text Fields + Photo Replacers)
           ======================================================== */}
        <div className="p-card" style={{ height: '100%', overflowY: 'auto', padding: '24px 22px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* 1. Home / Hero Form */}
          {activeSection === 'hero' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Home / Hero Section</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Landing hero headline, positioning badges, CTAs, and background imagery</p>
              </div>

              {/* Photo Replacer: Hero Background */}
              <ImageField
                label="Hero Background Drone Photo (Main Cinematic Backdrop)"
                section="hero"
                imageKey="home.hero.bg_image"
                currentImageUrl={getDraft('hero', 'home.hero.bg_image', '/hero-bg.png')}
                altText={getAlt('hero', 'home.hero.bg_image', '3XMAG survey drone flying over terrain')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              {/* Photo Replacers: Brand Logos */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '14px' }}>
                <ImageField
                  label="Brand Logo (Light Header)"
                  section="header"
                  imageKey="header.brand_logo_light"
                  currentImageUrl={getDraft('header', 'header.brand_logo_light', '/3xmag-logo.png')}
                  altText={getAlt('header', 'header.brand_logo_light', '3XMAG Logo Light')}
                  onImageUpload={handleImageUpload}
                  onAltChange={handleAltChange}
                />
                <ImageField
                  label="Brand Logo (Dark / Contrast)"
                  section="header"
                  imageKey="header.brand_logo_dark"
                  currentImageUrl={getDraft('header', 'header.brand_logo_dark', '/3xmag-logo.png')}
                  altText={getAlt('header', 'header.brand_logo_dark', '3XMAG Logo Dark')}
                  onImageUpload={handleImageUpload}
                  onAltChange={handleAltChange}
                />
              </div>

              <div>
                <label className="p-label">Main Headline</label>
                <textarea
                  rows={3}
                  value={getDraft('hero', 'home.hero.title')}
                  onChange={(e) => handleDraftChange('hero', 'home.hero.title', e.target.value)}
                  className="p-textarea"
                />
              </div>

              <div>
                <label className="p-label">Sub-Headline / Narrative</label>
                <textarea
                  rows={3}
                  value={getDraft('hero', 'home.hero.subhead')}
                  onChange={(e) => handleDraftChange('hero', 'home.hero.subhead', e.target.value)}
                  className="p-textarea"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                <div>
                  <label className="p-label">Autonomy Badge</label>
                  <input
                    type="text"
                    value={getDraft('hero', 'home.hero.badge_autonomy')}
                    onChange={(e) => handleDraftChange('hero', 'home.hero.badge_autonomy', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Founded Badge</label>
                  <input
                    type="text"
                    value={getDraft('hero', 'home.hero.badge_est')}
                    onChange={(e) => handleDraftChange('hero', 'home.hero.badge_est', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Base Location Badge</label>
                  <input
                    type="text"
                    value={getDraft('hero', 'home.hero.location')}
                    onChange={(e) => handleDraftChange('hero', 'home.hero.location', e.target.value)}
                    className="p-input"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="p-label">Explore Methods CTA</label>
                  <input
                    type="text"
                    value={getDraft('hero', 'home.hero.cta_methods', 'Explore Methods')}
                    onChange={(e) => handleDraftChange('hero', 'home.hero.cta_methods', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Contact CTA</label>
                  <input
                    type="text"
                    value={getDraft('hero', 'home.hero.cta_contact', 'Contact Us')}
                    onChange={(e) => handleDraftChange('hero', 'home.hero.cta_contact', e.target.value)}
                    className="p-input"
                  />
                </div>
              </div>
            </>
          )}

          {/* 2. About Us Form */}
          {activeSection === 'about' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>About Us &amp; Team</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Company story, mission statement, core principles, and leadership headshots</p>
              </div>

              {/* Sub-Tabs for About */}
              <div style={{ display: 'flex', gap: '6px', background: '#F1F5F9', padding: '3px', borderRadius: '8px' }}>
                {[
                  { id: 'story', label: 'Story & Mission' },
                  { id: 'values', label: 'Core Values' },
                  { id: 'team', label: 'Team Members' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setAboutSubTab(st.id)}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: 'none',
                      background: aboutSubTab === st.id ? '#FFFFFF' : 'transparent',
                      color: aboutSubTab === st.id ? '#0F172A' : '#64748B',
                      fontWeight: aboutSubTab === st.id ? 600 : 500,
                      fontSize: '0.74rem',
                      cursor: 'pointer',
                      boxShadow: aboutSubTab === st.id ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {aboutSubTab === 'story' && (
                <>
                  <ImageField
                    label="About Section Feature Photo (Field Drone Launch)"
                    section="about"
                    imageKey="about.feature_photo"
                    currentImageUrl={getDraft('about', 'about.feature_photo', '/about-drone-field.png')}
                    altText={getAlt('about', 'about.feature_photo', '3XMAG UAV survey drone flying over Canadian Shield')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <ImageField
                    label="Sensor Array Detail Photo"
                    section="about"
                    imageKey="about.sensor_photo"
                    currentImageUrl={getDraft('about', 'about.sensor_photo', '/about-sensor-detail.png')}
                    altText={getAlt('about', 'about.sensor_photo', 'Triaxial magnetometer sensor on boom')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">About Page Title</label>
                    <input
                      type="text"
                      value={getDraft('about', 'about.title', 'Pioneering High-Resolution Aerial Diagnostics')}
                      onChange={(e) => handleDraftChange('about', 'about.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">About Subtitle</label>
                    <textarea
                      rows={2}
                      value={getDraft('about', 'about.subtitle')}
                      onChange={(e) => handleDraftChange('about', 'about.subtitle', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Company Story &amp; Origin</label>
                    <textarea
                      rows={5}
                      value={getDraft('about', 'about.story')}
                      onChange={(e) => handleDraftChange('about', 'about.story', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Mission Statement</label>
                    <textarea
                      rows={3}
                      value={getDraft('about', 'about.mission')}
                      onChange={(e) => handleDraftChange('about', 'about.mission', e.target.value)}
                      className="p-textarea"
                    />
                  </div>
                </>
              )}

              {aboutSubTab === 'values' && (
                <>
                  <div>
                    <label className="p-label">Value 1: Title &amp; Description</label>
                    <input
                      type="text"
                      value={getDraft('about', 'about.val1_title', 'Sub-Nanotesla Precision')}
                      onChange={(e) => handleDraftChange('about', 'about.val1_title', e.target.value)}
                      className="p-input"
                      style={{ marginBottom: '6px' }}
                    />
                    <textarea
                      rows={2}
                      value={getDraft('about', 'about.val1_desc')}
                      onChange={(e) => handleDraftChange('about', 'about.val1_desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Value 2: Title &amp; Description</label>
                    <input
                      type="text"
                      value={getDraft('about', 'about.val2_title', 'Safety & Autonomy First')}
                      onChange={(e) => handleDraftChange('about', 'about.val2_title', e.target.value)}
                      className="p-input"
                      style={{ marginBottom: '6px' }}
                    />
                    <textarea
                      rows={2}
                      value={getDraft('about', 'about.val2_desc')}
                      onChange={(e) => handleDraftChange('about', 'about.val2_desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Value 3: Title &amp; Description</label>
                    <input
                      type="text"
                      value={getDraft('about', 'about.val3_title', 'Open Innovation')}
                      onChange={(e) => handleDraftChange('about', 'about.val3_title', e.target.value)}
                      className="p-input"
                      style={{ marginBottom: '6px' }}
                    />
                    <textarea
                      rows={2}
                      value={getDraft('about', 'about.val3_desc')}
                      onChange={(e) => handleDraftChange('about', 'about.val3_desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Value 4: Title &amp; Description</label>
                    <input
                      type="text"
                      value={getDraft('about', 'about.val4_title', 'Complete Integrity')}
                      onChange={(e) => handleDraftChange('about', 'about.val4_title', e.target.value)}
                      className="p-input"
                      style={{ marginBottom: '6px' }}
                    />
                    <textarea
                      rows={2}
                      value={getDraft('about', 'about.val4_desc')}
                      onChange={(e) => handleDraftChange('about', 'about.val4_desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>
                </>
              )}

              {aboutSubTab === 'team' && (
                <>
                  {/* Team Member 1 */}
                  <div style={{ padding: '14px', border: '1px solid #E2E8F0', borderRadius: '10px', background: '#FAFAFA' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F172A', display: 'block', marginBottom: '10px' }}>
                      Team Lead 1 (Founder &amp; Chief Geophysicist)
                    </span>
                    <ImageField
                      label="Headshot Photo"
                      section="about"
                      imageKey="about.team1_photo"
                      currentImageUrl={getDraft('about', 'about.team1_photo', '/hero-bg.png')}
                      altText={getAlt('about', 'about.team1_photo', 'Pablo Arzate')}
                      onImageUpload={handleImageUpload}
                      onAltChange={handleAltChange}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '10px' }}>
                      <div>
                        <label className="p-label">Full Name</label>
                        <input
                          type="text"
                          value={getDraft('about', 'about.team1_name', 'Pablo Arzate')}
                          onChange={(e) => handleDraftChange('about', 'about.team1_name', e.target.value)}
                          className="p-input"
                        />
                      </div>
                      <div>
                        <label className="p-label">Role / Title</label>
                        <input
                          type="text"
                          value={getDraft('about', 'about.team1_role', 'Founder & Chief Geophysicist')}
                          onChange={(e) => handleDraftChange('about', 'about.team1_role', e.target.value)}
                          className="p-input"
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: '8px' }}>
                      <label className="p-label">Biography</label>
                      <textarea
                        rows={2}
                        value={getDraft('about', 'about.team1_bio')}
                        onChange={(e) => handleDraftChange('about', 'about.team1_bio', e.target.value)}
                        className="p-textarea"
                      />
                    </div>
                  </div>

                  {/* Team Member 2 */}
                  <div style={{ padding: '14px', border: '1px solid #E2E8F0', borderRadius: '10px', background: '#FAFAFA' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F172A', display: 'block', marginBottom: '10px' }}>
                      Team Lead 2 (Flight Operations &amp; Safety Director)
                    </span>
                    <ImageField
                      label="Headshot Photo"
                      section="about"
                      imageKey="about.team2_photo"
                      currentImageUrl={getDraft('about', 'about.team2_photo', '/about-drone-field.png')}
                      altText={getAlt('about', 'about.team2_photo', 'Elena Rostova')}
                      onImageUpload={handleImageUpload}
                      onAltChange={handleAltChange}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '10px' }}>
                      <div>
                        <label className="p-label">Full Name</label>
                        <input
                          type="text"
                          value={getDraft('about', 'about.team2_name', 'Elena Rostova')}
                          onChange={(e) => handleDraftChange('about', 'about.team2_name', e.target.value)}
                          className="p-input"
                        />
                      </div>
                      <div>
                        <label className="p-label">Role / Title</label>
                        <input
                          type="text"
                          value={getDraft('about', 'about.team2_role', 'Flight Operations & Safety Director')}
                          onChange={(e) => handleDraftChange('about', 'about.team2_role', e.target.value)}
                          className="p-input"
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: '8px' }}>
                      <label className="p-label">Biography</label>
                      <textarea
                        rows={2}
                        value={getDraft('about', 'about.team2_bio')}
                        onChange={(e) => handleDraftChange('about', 'about.team2_bio', e.target.value)}
                        className="p-textarea"
                      />
                    </div>
                  </div>

                  {/* Team Member 3 */}
                  <div style={{ padding: '14px', border: '1px solid #E2E8F0', borderRadius: '10px', background: '#FAFAFA' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F172A', display: 'block', marginBottom: '10px' }}>
                      Team Lead 3 (Sensor Systems &amp; QC Lead)
                    </span>
                    <ImageField
                      label="Headshot Photo"
                      section="about"
                      imageKey="about.team3_photo"
                      currentImageUrl={getDraft('about', 'about.team3_photo', '/about-sensor-detail.png')}
                      altText={getAlt('about', 'about.team3_photo', 'Dr. Marcus Vance')}
                      onImageUpload={handleImageUpload}
                      onAltChange={handleAltChange}
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '10px' }}>
                      <div>
                        <label className="p-label">Full Name</label>
                        <input
                          type="text"
                          value={getDraft('about', 'about.team3_name', 'Dr. Marcus Vance')}
                          onChange={(e) => handleDraftChange('about', 'about.team3_name', e.target.value)}
                          className="p-input"
                        />
                      </div>
                      <div>
                        <label className="p-label">Role / Title</label>
                        <input
                          type="text"
                          value={getDraft('about', 'about.team3_role', 'Sensor Systems & QC Lead')}
                          onChange={(e) => handleDraftChange('about', 'about.team3_role', e.target.value)}
                          className="p-input"
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: '8px' }}>
                      <label className="p-label">Biography</label>
                      <textarea
                        rows={2}
                        value={getDraft('about', 'about.team3_bio')}
                        onChange={(e) => handleDraftChange('about', 'about.team3_bio', e.target.value)}
                        className="p-textarea"
                      />
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* 3. Survey Methods & Capabilities Form */}
          {activeSection === 'methods' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Survey Methods &amp; Capabilities</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Technical descriptions, specs, and sensor photos for the 3 core methods</p>
              </div>

              <div>
                <label className="p-label">Capabilities Overview Description</label>
                <textarea
                  rows={2}
                  value={getDraft('methods', 'methods.overview.desc')}
                  onChange={(e) => handleDraftChange('methods', 'methods.overview.desc', e.target.value)}
                  className="p-textarea"
                />
              </div>

              {/* Sub-Tabs */}
              <div style={{ display: 'flex', gap: '6px', background: '#F1F5F9', padding: '3px', borderRadius: '8px' }}>
                {[
                  { id: 'uav_mag', label: '1. UAV Aeromag' },
                  { id: 'lidar', label: '2. Forestry LiDAR' },
                  { id: 'radiometrics', label: '3. Radiometrics & Thermal' }
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setMethodsSubTab(st.id)}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: 'none',
                      background: methodsSubTab === st.id ? '#FFFFFF' : 'transparent',
                      color: methodsSubTab === st.id ? '#0F172A' : '#64748B',
                      fontWeight: methodsSubTab === st.id ? 600 : 500,
                      fontSize: '0.74rem',
                      cursor: 'pointer',
                      boxShadow: methodsSubTab === st.id ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Tab 1: UAV Aeromag */}
              {methodsSubTab === 'uav_mag' && (
                <>
                  <ImageField
                    label="Aeromagnetic Drone / Sensor Pod Photo"
                    section="methods"
                    imageKey="methods.mag.photo"
                    currentImageUrl={getDraft('methods', 'methods.mag.photo', '/sector-mining.png')}
                    altText={getAlt('methods', 'methods.mag.photo', 'Aeromagnetics survey drone')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Method Title</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.mag.title', 'Sub-Nanotesla Triaxial Aeromagnetics')}
                      onChange={(e) => handleDraftChange('methods', 'methods.mag.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Technical Description</label>
                    <textarea
                      rows={3}
                      value={getDraft('methods', 'methods.mag.desc')}
                      onChange={(e) => handleDraftChange('methods', 'methods.mag.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Sensor Specifications</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.mag.specs')}
                      onChange={(e) => handleDraftChange('methods', 'methods.mag.specs', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Ideal Use Cases</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.mag.use_cases')}
                      onChange={(e) => handleDraftChange('methods', 'methods.mag.use_cases', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}

              {/* Tab 2: Forestry LiDAR */}
              {methodsSubTab === 'lidar' && (
                <>
                  <ImageField
                    label="LiDAR Point Cloud / Aircraft Photo"
                    section="methods"
                    imageKey="methods.lidar.photo"
                    currentImageUrl={getDraft('methods', 'methods.lidar.photo', '/case-lidar.png')}
                    altText={getAlt('methods', 'methods.lidar.photo', 'LiDAR 3D point cloud bare-earth elevation')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Method Title</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.lidar.title', 'Multi-Return LiDAR & Elevation Modeling')}
                      onChange={(e) => handleDraftChange('methods', 'methods.lidar.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Canopy Penetration &amp; Description</label>
                    <textarea
                      rows={3}
                      value={getDraft('methods', 'methods.lidar.desc')}
                      onChange={(e) => handleDraftChange('methods', 'methods.lidar.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Elevation Accuracy &amp; Sensor Specs</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.lidar.specs')}
                      onChange={(e) => handleDraftChange('methods', 'methods.lidar.specs', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Ideal Use Cases</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.lidar.use_cases')}
                      onChange={(e) => handleDraftChange('methods', 'methods.lidar.use_cases', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}

              {/* Tab 3: Radiometrics & Thermal */}
              {methodsSubTab === 'radiometrics' && (
                <>
                  <ImageField
                    label="Radiometrics &amp; Thermal Sensor Hardware Photo"
                    section="methods"
                    imageKey="methods.radiometrics.photo"
                    currentImageUrl={getDraft('methods', 'methods.radiometrics.photo', '/case-uxo.png')}
                    altText={getAlt('methods', 'methods.radiometrics.photo', 'Gamma-ray and thermal sensor')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Method Title</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.radiometrics.title', 'Gamma-Ray Spectrometry & Thermal IR')}
                      onChange={(e) => handleDraftChange('methods', 'methods.radiometrics.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Gamma-Ray &amp; Thermal Sensor Description</label>
                    <textarea
                      rows={3}
                      value={getDraft('methods', 'methods.radiometrics.desc')}
                      onChange={(e) => handleDraftChange('methods', 'methods.radiometrics.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Sensor Specifications</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.radiometrics.specs')}
                      onChange={(e) => handleDraftChange('methods', 'methods.radiometrics.specs', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Ideal Use Cases</label>
                    <input
                      type="text"
                      value={getDraft('methods', 'methods.radiometrics.use_cases')}
                      onChange={(e) => handleDraftChange('methods', 'methods.radiometrics.use_cases', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {/* 4. Industries & Solutions Form */}
          {activeSection === 'industries' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Industries &amp; Solutions</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Headings, descriptions, and hero photos for each sector tile</p>
              </div>

              {/* Sub-Tabs */}
              <div style={{ display: 'flex', gap: '4px', background: '#F1F5F9', padding: '3px', borderRadius: '8px' }}>
                {[
                  { id: 'mining', label: 'Mining' },
                  { id: 'defense', label: 'Defense' },
                  { id: 'env', label: 'Environment' },
                  { id: 'collab', label: 'Collaboration' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setIndustriesSubTab(st.id)}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: 'none',
                      background: industriesSubTab === st.id ? '#FFFFFF' : 'transparent',
                      color: industriesSubTab === st.id ? '#0F172A' : '#64748B',
                      fontWeight: industriesSubTab === st.id ? 600 : 500,
                      fontSize: '0.74rem',
                      cursor: 'pointer',
                      boxShadow: industriesSubTab === st.id ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Mining */}
              {industriesSubTab === 'mining' && (
                <>
                  <ImageField
                    label="Mining Sector Hero Photo"
                    section="industries"
                    imageKey="industries.mining.photo"
                    currentImageUrl={getDraft('industries', 'industries.mining.photo', '/sector-mining.png')}
                    altText={getAlt('industries', 'industries.mining.photo', 'Mining and Critical Minerals')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Mining Sector Heading</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.mining.title', 'Mining & Critical Minerals')}
                      onChange={(e) => handleDraftChange('industries', 'industries.mining.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Sector Description</label>
                    <textarea
                      rows={3}
                      value={getDraft('industries', 'industries.mining.desc')}
                      onChange={(e) => handleDraftChange('industries', 'industries.mining.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Target Minerals List</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.mining.minerals')}
                      onChange={(e) => handleDraftChange('industries', 'industries.mining.minerals', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}

              {/* Defense */}
              {industriesSubTab === 'defense' && (
                <>
                  <ImageField
                    label="Defense Sector Hero Photo"
                    section="industries"
                    imageKey="industries.defense.photo"
                    currentImageUrl={getDraft('industries', 'industries.defense.photo', '/sector-defense.png')}
                    altText={getAlt('industries', 'industries.defense.photo', 'Defense and UXO Remediation')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Defense Sector Heading</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.defense.title', 'Defense & Government')}
                      onChange={(e) => handleDraftChange('industries', 'industries.defense.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">UXO Clearance Description</label>
                    <textarea
                      rows={3}
                      value={getDraft('industries', 'industries.defense.desc')}
                      onChange={(e) => handleDraftChange('industries', 'industries.defense.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Defense Capabilities &amp; Specs</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.defense.specs')}
                      onChange={(e) => handleDraftChange('industries', 'industries.defense.specs', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}

              {/* Environmental */}
              {industriesSubTab === 'env' && (
                <>
                  <ImageField
                    label="Environmental Sector Hero Photo"
                    section="industries"
                    imageKey="industries.env.photo"
                    currentImageUrl={getDraft('industries', 'industries.env.photo', '/sector-env.png')}
                    altText={getAlt('industries', 'industries.env.photo', 'Environmental and Forestry Analytics')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Environmental Sector Heading</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.env.title', 'Environmental & Infrastructure')}
                      onChange={(e) => handleDraftChange('industries', 'industries.env.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Environmental Hydrology Description</label>
                    <textarea
                      rows={3}
                      value={getDraft('industries', 'industries.env.desc')}
                      onChange={(e) => handleDraftChange('industries', 'industries.env.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Environmental Metrics</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.env.metrics')}
                      onChange={(e) => handleDraftChange('industries', 'industries.env.metrics', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}

              {/* Collaboration */}
              {industriesSubTab === 'collab' && (
                <>
                  <ImageField
                    label="Special Collaboration Hero Photo"
                    section="industries"
                    imageKey="industries.collab.photo"
                    currentImageUrl={getDraft('industries', 'industries.collab.photo', '/sector-collab.png')}
                    altText={getAlt('industries', 'industries.collab.photo', 'Special Academic Collaboration')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Special Collaboration Heading</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.collab.title', 'Special Collaboration')}
                      onChange={(e) => handleDraftChange('industries', 'industries.collab.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div>
                    <label className="p-label">Academic &amp; Quantum Calibration Text</label>
                    <textarea
                      rows={3}
                      value={getDraft('industries', 'industries.collab.desc')}
                      onChange={(e) => handleDraftChange('industries', 'industries.collab.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Research Focus &amp; Partners</label>
                    <input
                      type="text"
                      value={getDraft('industries', 'industries.collab.focus')}
                      onChange={(e) => handleDraftChange('industries', 'industries.collab.focus', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {/* 5. Drone Hardware Form */}
          {activeSection === 'hardware' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Drone Hardware (3XMAG-X6)</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Flagship aircraft specifications and high-resolution engineering photography</p>
              </div>

              {/* Hardware Photo 1 */}
              <ImageField
                label="Aircraft Front-Quarter Photo"
                section="hardware"
                imageKey="hardware.drone.photo_main"
                currentImageUrl={getDraft('hardware', 'hardware.drone.photo_main', '/hero-bg.png')}
                altText={getAlt('hardware', 'hardware.drone.photo_main', '3XMAG-X6 survey hexacopter aircraft')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              {/* Hardware Photo 2 */}
              <ImageField
                label="Sensor Array Boom Closeup Photo"
                section="hardware"
                imageKey="hardware.drone.photo_sensor"
                currentImageUrl={getDraft('hardware', 'hardware.drone.photo_sensor', '/about-sensor-detail.png')}
                altText={getAlt('hardware', 'hardware.drone.photo_sensor', 'Active magnetometer sensor pod')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              {/* Hardware Photo 3 */}
              <ImageField
                label="Battery &amp; Propulsion Assembly Closeup Photo"
                section="hardware"
                imageKey="hardware.drone.photo_propulsion"
                currentImageUrl={getDraft('hardware', 'hardware.drone.photo_propulsion', '/about-drone-field.png')}
                altText={getAlt('hardware', 'hardware.drone.photo_propulsion', 'Motor and propulsion closeup')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              <div>
                <label className="p-label">Aircraft Section Title</label>
                <input
                  type="text"
                  value={getDraft('hardware', 'hardware.drone.title', '3XMAG-X6 Survey Drone')}
                  onChange={(e) => handleDraftChange('hardware', 'hardware.drone.title', e.target.value)}
                  className="p-input"
                />
              </div>

              <div>
                <label className="p-label">Flagship Model Name</label>
                <input
                  type="text"
                  value={getDraft('hardware', 'hardware.drone.model_name', '3XMAG-X6 HEAVY HEXACOPTER')}
                  onChange={(e) => handleDraftChange('hardware', 'hardware.drone.model_name', e.target.value)}
                  className="p-input"
                />
              </div>

              <div>
                <label className="p-label">Overview Summary Paragraph</label>
                <textarea
                  rows={3}
                  value={getDraft('hardware', 'hardware.drone.description')}
                  onChange={(e) => handleDraftChange('hardware', 'hardware.drone.description', e.target.value)}
                  className="p-textarea"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="p-label">Rotor Wingspan</label>
                  <input
                    type="text"
                    value={getDraft('hardware', 'hardware.drone.wingspan')}
                    onChange={(e) => handleDraftChange('hardware', 'hardware.drone.wingspan', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Flight Endurance</label>
                  <input
                    type="text"
                    value={getDraft('hardware', 'hardware.drone.endurance')}
                    onChange={(e) => handleDraftChange('hardware', 'hardware.drone.endurance', e.target.value)}
                    className="p-input"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label className="p-label">Max Sensor Payload</label>
                  <input
                    type="text"
                    value={getDraft('hardware', 'hardware.drone.payload_capacity')}
                    onChange={(e) => handleDraftChange('hardware', 'hardware.drone.payload_capacity', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Nominal Survey Velocity</label>
                  <input
                    type="text"
                    value={getDraft('hardware', 'hardware.drone.flight_speed')}
                    onChange={(e) => handleDraftChange('hardware', 'hardware.drone.flight_speed', e.target.value)}
                    className="p-input"
                  />
                </div>
              </div>

              <div>
                <label className="p-label">Active Noise Compensation</label>
                <input
                  type="text"
                  value={getDraft('hardware', 'hardware.drone.noise_compensation')}
                  onChange={(e) => handleDraftChange('hardware', 'hardware.drone.noise_compensation', e.target.value)}
                  className="p-input"
                />
              </div>
            </>
          )}

          {/* 6. Case Studies Form */}
          {activeSection === 'cases' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Case Studies &amp; Priority Engagements</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Case reports, survey outcomes, cover photos, and magnetic anomaly heatmaps</p>
              </div>

              {/* Sub-Tabs */}
              <div style={{ display: 'flex', gap: '4px', background: '#F1F5F9', padding: '3px', borderRadius: '8px' }}>
                {[
                  { id: 'cs1', label: '1. Mer Bleue UXO' },
                  { id: 'cs2', label: '2. Ottawa LiDAR' },
                  { id: 'cs3', label: '3. Sudbury Nickel' },
                ].map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setCasesSubTab(st.id)}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: 'none',
                      background: casesSubTab === st.id ? '#FFFFFF' : 'transparent',
                      color: casesSubTab === st.id ? '#0F172A' : '#64748B',
                      fontWeight: casesSubTab === st.id ? 600 : 500,
                      fontSize: '0.74rem',
                      cursor: 'pointer',
                      boxShadow: casesSubTab === st.id ? '0 1px 2px rgba(0,0,0,0.05)' : 'none',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Case 1: Mer Bleue */}
              {casesSubTab === 'cs1' && (
                <>
                  <ImageField
                    label="Case Study Main Cover Photo"
                    section="cases"
                    imageKey="cases.cs1.photo_cover"
                    currentImageUrl={getDraft('cases', 'cases.cs1.photo_cover', '/case-uxo.png')}
                    altText={getAlt('cases', 'cases.cs1.photo_cover', 'Mer Bleue UXO mapping operation')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <ImageField
                    label="Magnetic Anomaly Heatmap Image"
                    section="cases"
                    imageKey="cases.cs1.photo_heatmap"
                    currentImageUrl={getDraft('cases', 'cases.cs1.photo_heatmap', '/sector-defense.png')}
                    altText={getAlt('cases', 'cases.cs1.photo_heatmap', 'Before and after magnetic anomaly grid')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Project Title</label>
                    <input
                      type="text"
                      value={getDraft('cases', 'cases.cs1.title', 'Mer Bleue Ordnance Mapping')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs1.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label className="p-label">Client Name</label>
                      <input
                        type="text"
                        value={getDraft('cases', 'cases.cs1.client', 'Department of National Defence')}
                        onChange={(e) => handleDraftChange('cases', 'cases.cs1.client', e.target.value)}
                        className="p-input"
                      />
                    </div>
                    <div>
                      <label className="p-label">Sector Tag</label>
                      <input
                        type="text"
                        value={getDraft('cases', 'cases.cs1.tag', 'Defense & Remediation')}
                        onChange={(e) => handleDraftChange('cases', 'cases.cs1.tag', e.target.value)}
                        className="p-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="p-label">Summary</label>
                    <textarea
                      rows={3}
                      value={getDraft('cases', 'cases.cs1.desc')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs1.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Results &amp; Outcomes Metrics</label>
                    <input
                      type="text"
                      value={getDraft('cases', 'cases.cs1.results')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs1.results', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}

              {/* Case 2: Ottawa Forestry LiDAR */}
              {casesSubTab === 'cs2' && (
                <>
                  <ImageField
                    label="Case Study Main Cover Photo"
                    section="cases"
                    imageKey="cases.cs2.photo_cover"
                    currentImageUrl={getDraft('cases', 'cases.cs2.photo_cover', '/case-lidar.png')}
                    altText={getAlt('cases', 'cases.cs2.photo_cover', 'Ottawa Biomass & Volume LiDAR survey')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <ImageField
                    label="LiDAR Elevation Heatmap Image"
                    section="cases"
                    imageKey="cases.cs2.photo_heatmap"
                    currentImageUrl={getDraft('cases', 'cases.cs2.photo_heatmap', '/sector-env.png')}
                    altText={getAlt('cases', 'cases.cs2.photo_heatmap', 'Elevation contour canopy profile')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Project Title</label>
                    <input
                      type="text"
                      value={getDraft('cases', 'cases.cs2.title', 'Ottawa Biomass & Volume Audit')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs2.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label className="p-label">Client Name</label>
                      <input
                        type="text"
                        value={getDraft('cases', 'cases.cs2.client', 'Eastern Ontario Forestry Council')}
                        onChange={(e) => handleDraftChange('cases', 'cases.cs2.client', e.target.value)}
                        className="p-input"
                      />
                    </div>
                    <div>
                      <label className="p-label">Sector Tag</label>
                      <input
                        type="text"
                        value={getDraft('cases', 'cases.cs2.tag', 'Environmental Analytics')}
                        onChange={(e) => handleDraftChange('cases', 'cases.cs2.tag', e.target.value)}
                        className="p-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="p-label">Summary</label>
                    <textarea
                      rows={3}
                      value={getDraft('cases', 'cases.cs2.desc')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs2.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Results &amp; Outcomes Metrics</label>
                    <input
                      type="text"
                      value={getDraft('cases', 'cases.cs2.results')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs2.results', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}

              {/* Case 3: Sudbury Nickel */}
              {casesSubTab === 'cs3' && (
                <>
                  <ImageField
                    label="Case Study Main Cover Photo"
                    section="cases"
                    imageKey="cases.cs3.photo_cover"
                    currentImageUrl={getDraft('cases', 'cases.cs3.photo_cover', '/sector-mining.png')}
                    altText={getAlt('cases', 'cases.cs3.photo_cover', 'Sudbury nickel deposit aeromag survey')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <ImageField
                    label="Magnetic Grid Heatmap Image"
                    section="cases"
                    imageKey="cases.cs3.photo_heatmap"
                    currentImageUrl={getDraft('cases', 'cases.cs3.photo_heatmap', '/about-drone-field.png')}
                    altText={getAlt('cases', 'cases.cs3.photo_heatmap', 'Total magnetic intensity residual map')}
                    onImageUpload={handleImageUpload}
                    onAltChange={handleAltChange}
                  />

                  <div>
                    <label className="p-label">Project Title</label>
                    <input
                      type="text"
                      value={getDraft('cases', 'cases.cs3.title', 'Sudbury Nickel Deposit Delineation')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs3.title', e.target.value)}
                      className="p-input"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label className="p-label">Client Name</label>
                      <input
                        type="text"
                        value={getDraft('cases', 'cases.cs3.client', 'Northern Shield Resources')}
                        onChange={(e) => handleDraftChange('cases', 'cases.cs3.client', e.target.value)}
                        className="p-input"
                      />
                    </div>
                    <div>
                      <label className="p-label">Sector Tag</label>
                      <input
                        type="text"
                        value={getDraft('cases', 'cases.cs3.tag', 'Mineral Exploration')}
                        onChange={(e) => handleDraftChange('cases', 'cases.cs3.tag', e.target.value)}
                        className="p-input"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="p-label">Summary</label>
                    <textarea
                      rows={3}
                      value={getDraft('cases', 'cases.cs3.desc')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs3.desc', e.target.value)}
                      className="p-textarea"
                    />
                  </div>

                  <div>
                    <label className="p-label">Results &amp; Outcomes Metrics</label>
                    <input
                      type="text"
                      value={getDraft('cases', 'cases.cs3.results')}
                      onChange={(e) => handleDraftChange('cases', 'cases.cs3.results', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </>
              )}
            </>
          )}

          {/* 7. Operations Map Form */}
          {activeSection === 'map' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Interactive Operations Map Copy</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Field deployment headlines, confidential tenure notices, and category legend labels</p>
              </div>

              <ImageField
                label="Operations Footprint Reference Photo"
                section="map"
                imageKey="map.reference_photo"
                currentImageUrl={getDraft('map', 'map.reference_photo', '/case-uxo.png')}
                altText={getAlt('map', 'map.reference_photo', 'Operations spatial footprint')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              <div>
                <label className="p-label">Section Heading</label>
                <input
                  type="text"
                  value={getDraft('map', 'map.headline', 'Survey Operations Map')}
                  onChange={(e) => handleDraftChange('map', 'map.headline', e.target.value)}
                  className="p-input"
                />
              </div>

              <div>
                <label className="p-label">Descriptive Subtitle</label>
                <textarea
                  rows={3}
                  value={getDraft('map', 'map.subhead')}
                  onChange={(e) => handleDraftChange('map', 'map.subhead', e.target.value)}
                  className="p-textarea"
                />
              </div>

              <div>
                <label className="p-label">Coordinate Privacy Disclaimer</label>
                <input
                  type="text"
                  value={getDraft('map', 'map.disclaimer')}
                  onChange={(e) => handleDraftChange('map', 'map.disclaimer', e.target.value)}
                  className="p-input"
                />
              </div>

              <div style={{ paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#0F172A', display: 'block', marginBottom: '8px' }}>
                  Sector Legend Labels
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <label className="p-label">Mining Legend</label>
                    <input
                      type="text"
                      value={getDraft('map', 'map.legend_mining', 'Mining & Critical Minerals')}
                      onChange={(e) => handleDraftChange('map', 'map.legend_mining', e.target.value)}
                      className="p-input"
                    />
                  </div>
                  <div>
                    <label className="p-label">Defense Legend</label>
                    <input
                      type="text"
                      value={getDraft('map', 'map.legend_defense', 'Defense & Government')}
                      onChange={(e) => handleDraftChange('map', 'map.legend_defense', e.target.value)}
                      className="p-input"
                    />
                  </div>
                  <div>
                    <label className="p-label">Environmental Legend</label>
                    <input
                      type="text"
                      value={getDraft('map', 'map.legend_env', 'Environmental & Infrastructure')}
                      onChange={(e) => handleDraftChange('map', 'map.legend_env', e.target.value)}
                      className="p-input"
                    />
                  </div>
                  <div>
                    <label className="p-label">Collaboration Legend</label>
                    <input
                      type="text"
                      value={getDraft('map', 'map.legend_collab', 'Special Collaboration')}
                      onChange={(e) => handleDraftChange('map', 'map.legend_collab', e.target.value)}
                      className="p-input"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 8. Consultation Wizard Form */}
          {activeSection === 'wizard' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Consultation Wizard (Contact)</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Survey intake wizard steps, CTA headline, and client confirmation text</p>
              </div>

              <ImageField
                label="Consultation Banner Photo"
                section="wizard"
                imageKey="wizard.banner_photo"
                currentImageUrl={getDraft('wizard', 'wizard.banner_photo', '/hero-bg.png')}
                altText={getAlt('wizard', 'wizard.banner_photo', 'Consultation intake mission planning banner')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              <div>
                <label className="p-label">Intake Headline</label>
                <input
                  type="text"
                  value={getDraft('wizard', 'wizard.header_title', 'Ready to launch your aerial survey operation?')}
                  onChange={(e) => handleDraftChange('wizard', 'wizard.header_title', e.target.value)}
                  className="p-input"
                />
              </div>

              <div>
                <label className="p-label">Subtitle</label>
                <textarea
                  rows={2}
                  value={getDraft('wizard', 'wizard.subtitle')}
                  onChange={(e) => handleDraftChange('wizard', 'wizard.subtitle', e.target.value)}
                  className="p-textarea"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label className="p-label">Step 1 Name</label>
                  <input
                    type="text"
                    value={getDraft('wizard', 'wizard.step1_title', 'Contact Information & Role')}
                    onChange={(e) => handleDraftChange('wizard', 'wizard.step1_title', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Step 2 Name</label>
                  <input
                    type="text"
                    value={getDraft('wizard', 'wizard.step2_title', 'Organization & Claim Tenures')}
                    onChange={(e) => handleDraftChange('wizard', 'wizard.step2_title', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Step 3 Name</label>
                  <input
                    type="text"
                    value={getDraft('wizard', 'wizard.step3_title', 'Project Scope & Survey Size')}
                    onChange={(e) => handleDraftChange('wizard', 'wizard.step3_title', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Step 4 Name</label>
                  <input
                    type="text"
                    value={getDraft('wizard', 'wizard.step4_title', 'Services & Spatial File Upload')}
                    onChange={(e) => handleDraftChange('wizard', 'wizard.step4_title', e.target.value)}
                    className="p-input"
                  />
                </div>
              </div>

              <div>
                <label className="p-label">Submission Success Confirmation Message</label>
                <textarea
                  rows={3}
                  value={getDraft('wizard', 'wizard.success_message')}
                  onChange={(e) => handleDraftChange('wizard', 'wizard.success_message', e.target.value)}
                  className="p-textarea"
                />
              </div>
            </>
          )}

          {/* 9. Footer & Global Form */}
          {activeSection === 'footer_seo' && (
            <>
              <div>
                <h3 style={{ fontSize: '0.98rem', fontWeight: 700, color: '#0F172A', margin: 0 }}>Footer &amp; Global Settings</h3>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '3px 0 0' }}>Company address, contact numbers, secondary logos, and Google SERP metadata</p>
              </div>

              <ImageField
                label="Footer Secondary Logo"
                section="footer"
                imageKey="footer.secondary_logo"
                currentImageUrl={getDraft('footer', 'footer.secondary_logo', '/3xmag-logo.png')}
                altText={getAlt('footer', 'footer.secondary_logo', '3XMAG secondary logo mark')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              <ImageField
                label="Partner / Certification Badge"
                section="footer"
                imageKey="footer.cert_badge"
                currentImageUrl={getDraft('footer', 'footer.cert_badge', '/case-uxo.png')}
                altText={getAlt('footer', 'footer.cert_badge', 'Transport Canada UAV Compliant operator')}
                onImageUpload={handleImageUpload}
                onAltChange={handleAltChange}
              />

              <div>
                <label className="p-label">Brand Title</label>
                <input
                  type="text"
                  value={getDraft('footer', 'footer.brand', '3XMAG Technologies Inc.')}
                  onChange={(e) => handleDraftChange('footer', 'footer.brand', e.target.value)}
                  className="p-input"
                />
              </div>

              <div>
                <label className="p-label">Headquarters Address</label>
                <input
                  type="text"
                  value={getDraft('footer', 'footer.address')}
                  onChange={(e) => handleDraftChange('footer', 'footer.address', e.target.value)}
                  className="p-input"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div>
                  <label className="p-label">Contact Email</label>
                  <input
                    type="email"
                    value={getDraft('footer', 'footer.email')}
                    onChange={(e) => handleDraftChange('footer', 'footer.email', e.target.value)}
                    className="p-input"
                  />
                </div>
                <div>
                  <label className="p-label">Phone Number</label>
                  <input
                    type="text"
                    value={getDraft('footer', 'footer.phone', '+1 (613) 555-0199')}
                    onChange={(e) => handleDraftChange('footer', 'footer.phone', e.target.value)}
                    className="p-input"
                  />
                </div>
              </div>

              <div>
                <label className="p-label">Copyright Line</label>
                <input
                  type="text"
                  value={getDraft('footer', 'footer.copyright')}
                  onChange={(e) => handleDraftChange('footer', 'footer.copyright', e.target.value)}
                  className="p-input"
                />
              </div>

              <div>
                <label className="p-label">Legal Compliance &amp; Regulatory Disclaimer</label>
                <input
                  type="text"
                  value={getDraft('footer', 'footer.compliance')}
                  onChange={(e) => handleDraftChange('footer', 'footer.compliance', e.target.value)}
                  className="p-input"
                />
              </div>

              <div style={{ paddingTop: '12px', borderTop: '1px solid #F1F5F9' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F172A', display: 'block', marginBottom: '8px' }}>
                  Google SERP Metadata
                </span>
                <input
                  type="text"
                  value={seoSettings.home?.title || ''}
                  onChange={(e) => updateSeo('home', e.target.value, seoSettings.home?.description || '')}
                  className="p-input"
                  placeholder="Meta Title"
                  style={{ marginBottom: '8px' }}
                />
                <textarea
                  rows={2}
                  value={seoSettings.home?.description || ''}
                  onChange={(e) => updateSeo('home', seoSettings.home?.title || '', e.target.value)}
                  className="p-textarea"
                  placeholder="Meta Description"
                />
              </div>
            </>
          )}

        </div>

        {/* ========================================================
            COLUMN 3: Real Website Live Iframe Preview
           ======================================================== */}
        <div className="p-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          
          {/* Preview Toolbar */}
          <div style={{ padding: '10px 16px', background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#0F172A' }}>
                Live Website Preview
              </span>
              <span className="p-badge p-badge-green" style={{ fontSize: '0.66rem' }}>
                <span className="p-badge-dot" /> Live
              </span>
            </div>

            {/* Viewport Mode Switcher */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#FFFFFF', padding: '2px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
              <button
                onClick={() => setViewportMode('desktop')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  background: viewportMode === 'desktop' ? '#18181B' : 'transparent',
                  color: viewportMode === 'desktop' ? '#FFFFFF' : '#64748B',
                  fontWeight: viewportMode === 'desktop' ? 600 : 500,
                  fontSize: '0.74rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <Monitor size={12} /> Desktop (100%)
              </button>

              <button
                onClick={() => setViewportMode('mobile')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  border: 'none',
                  background: viewportMode === 'mobile' ? '#18181B' : 'transparent',
                  color: viewportMode === 'mobile' ? '#FFFFFF' : '#64748B',
                  fontWeight: viewportMode === 'mobile' ? 600 : 500,
                  fontSize: '0.74rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                <Smartphone size={12} /> Mobile (375px)
              </button>
            </div>
          </div>

          {/* Real Website Iframe Embed */}
          <div 
            style={{ 
              flex: 1, 
              background: '#0B0F19', 
              overflow: 'hidden', 
              display: 'flex', 
              justifyContent: 'center',
              position: 'relative'
            }}
          >
            <div 
              style={{ 
                width: viewportMode === 'mobile' ? '375px' : '100%', 
                height: '100%', 
                transition: 'width 0.25s cubic-bezier(0.16, 1, 0.3, 1)', 
                borderLeft: viewportMode === 'mobile' ? '1px solid #334155' : 'none',
                borderRight: viewportMode === 'mobile' ? '1px solid #334155' : 'none',
                background: '#000000',
                boxShadow: viewportMode === 'mobile' ? '0 0 30px rgba(0,0,0,0.6)' : 'none'
              }}
            >
              <iframe
                id="live-website-preview"
                ref={iframeRef}
                src="/?preview=true"
                title="Live 3XMAG Website"
                style={{
                  width: '100%',
                  height: '100%',
                  border: 0,
                  display: 'block'
                }}
                onLoad={handleIframeLoad}
              />
            </div>
          </div>

        </div>

      </div>

      {/* Revisions & Audit Drawer */}
      {historyDrawerOpen && (
        <div className="p-drawer-backdrop" onClick={() => setHistoryDrawerOpen(false)}>
          <div className="p-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="p-drawer-header">
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Content Version Revisions</h3>
              <button onClick={() => setHistoryDrawerOpen(false)} className="p-btn p-btn-secondary p-btn-sm">
                <X size={14} />
              </button>
            </div>

            <div className="p-drawer-body">
              <p style={{ fontSize: '0.82rem', color: '#64748B', marginBottom: '14px' }}>
                Recent content commits and published revisions recorded in the audit trail.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {auditLogs.slice(0, 8).map((log) => (
                  <div key={log.id} style={{ padding: '12px 14px', border: '1px solid #E2E8F0', borderRadius: '8px', background: '#F8FAFC' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.84rem', color: '#0F172A' }}>{log.action}</span>
                      <span style={{ fontSize: '0.72rem', color: '#64748B' }}>{log.timestamp}</span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#475569', marginTop: '3px' }}>
                      By {log.actor} ({log.role})
                    </div>
                    <div style={{ fontSize: '0.76rem', color: '#1E293B', marginTop: '6px', background: '#FFFFFF', padding: '6px 10px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
                      {log.details}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-drawer-footer">
              <button onClick={() => setHistoryDrawerOpen(false)} className="p-btn p-btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
