import React, { useContext } from 'react';
import { AppContext } from '../context/AppContext';
import { 
  ArrowLeft, Target, Layers, Activity, Zap, 
  CheckCircle2, ArrowRight
} from 'lucide-react';

const METHOD_DATA = {
  'method-uav-mag': {
    title: 'UAV Aeromagnetics',
    badge: 'Geophysical Mapping Method',
    icon: <Target size={48} className="sector-page-icon mining" />,
    bannerGradient: 'linear-gradient(135deg, #e9effd 0%, #cbdcfc 100%)',
    overview: 'We mount high-sensitivity triaxial fluxgate and cesium-vapor magnetometers on custom, composite-engineered drone frames. Our active motor noise isolation booms reduce magnetic signatures, allowing sub-nanotesla mapping of geologic contacts and ordnance.',
    benefits: [
      { title: 'Sub-Nanotesla Sensitivity', desc: 'Detect micro-anomalies and dipole variations down to 0.1 nT at low-altitudes.' },
      { title: 'Zero Ground Footprint', desc: 'Bypass line cutting, dense brush hazards, and swampy wetlands safely.' },
      { title: 'High Flight Density', desc: 'Collect dense flight lines (down to 5m spacing) for unmatched spatial resolution.' }
    ],
    services: [
      { name: 'Triaxial Sensor Grid Sweeps', detail: 'Acquiring magnetic gradients in three orthogonal dimensions.' },
      { name: 'Diurnal Base-Station Correction', detail: 'Filtering solar fluctuations and diurnal magnetic drifts from raw logs.' },
      { name: 'Geomagnetic Map Processing', detail: 'Delivering Reduced-to-Pole (RTP) grids and analytic signal maps.' }
    ],
    applications: [
      'Mineral exploration targeting (shear zones, dykes, faults)',
      'Buried unexploded ordnance (UXO) detection and safety clear grids',
      'Underground utility, pipeline, and steel drum casing mapping',
      'Geological structural mapping beneath overburden and water tables'
    ],
    caseStudy: {
      title: 'Sudbury Contact Zone Survey',
      challenge: 'Industrial power grids created strong electromagnetic noise, obscuring copper-nickel contacts.',
      solution: 'Deployed our X6 sensor boom with real-time digital filtering and noise offset calibrations.',
      results: 'Successfully mapped structural contacts, outlining three gold-nickel targets.'
    }
  },
  'method-lidar': {
    title: 'Forestry LiDAR Analytics',
    badge: 'Aerial Laser Scanning Method',
    icon: <Layers size={48} className="sector-page-icon env" />,
    bannerGradient: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
    overview: 'Our multi-return laser scanners fire thousands of pulses per second, penetrating dense deciduous and coniferous canopies to map vertical forest structures, bare-earth contours, and calculate biomass volumes.',
    benefits: [
      { title: 'Canopy Penetration', desc: 'Acquire true ground topography even under heavy summer tree covers.' },
      { title: 'High Point Density', desc: 'Collect up to 120 points/m² for individual tree crown metrics.' },
      { title: 'Rapid Volume Audits', desc: 'Survey large timber leases and wetlands at a fraction of manual cruising costs.' }
    ],
    services: [
      { name: 'Bare-Earth DTM Generation', detail: 'Digitally removing canopy structures to reveal topography.' },
      { name: 'Biomass & Crown Density Modeling', detail: 'Calculating vegetation canopy volume indices and tree heights.' },
      { name: 'Transmission Line Auditing', detail: 'Mapping vegetation encroachment distances along power utility corridors.' }
    ],
    applications: [
      'Commercial forestry timber volume auditing and planning',
      'Watershed runoff modeling and digital elevation contours',
      'Wildfire fuel hazard loading and canopy spacing mapping',
      'Pipeline right-of-way vegetation encroachment checks'
    ],
    caseStudy: {
      title: 'Ottawa Slope Stability Analysis',
      challenge: 'Dense vegetation along river slopes prevented standard camera flights from spotting soil slips.',
      solution: 'Executed a uniform terrain-following LiDAR sweep under high-wind conditions.',
      results: 'Delivered centimeter-level bare-earth contour maps, identifying two landslide slip hazard zones.'
    }
  },
  'method-radiometrics': {
    title: 'Environmental Radiometrics',
    badge: 'Spectral & Thermal Sensing Method',
    icon: <Activity size={48} className="sector-page-icon collab" />,
    bannerGradient: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
    overview: 'We integrate multi-spectral and thermal infrared sensors to map surface heat, soil moisture, and ecosystem indices. Our thermal analytics track surface water drainage paths and inspect industrial pipeline corridors.',
    benefits: [
      { title: 'Multispectral Indices', desc: 'Generate NDVI and NDWI layers to track soil moisture and vegetation stress.' },
      { title: 'Thermal Leak Auditing', desc: 'Isolate groundwater seepages, pipeline leaks, and heat losses in industrial sites.' },
      { title: 'Regional Watershed Sweeps', desc: 'Rapidly profile vast river basins, wetlands, and tailing ponds.' }
    ],
    services: [
      { name: 'Thermal Infrared Anomalies', detail: 'Calibrated temperature maps showing water pooling and thermal leaks.' },
      { name: 'Multispectral Index Processing', detail: 'Creating moisture indexes and soil saturation grids.' },
      { name: 'Ecological Health Monitoring', detail: 'Tracing runoffs, wetland borders, and agricultural stress zones.' }
    ],
    applications: [
      'Agricultural soil moisture and crop health spatial audits',
      'Tailings pond containment inspections and pipeline seepage tracing',
      'Wetlands boundary mapping and drainage hydrology profiling',
      'Industrial facility and utility corridor thermal audits'
    ],
    caseStudy: {
      title: 'Mer Bleue Wetland Hydrological Sweep',
      challenge: 'Variable water tables and fragile ecosystems made ground water tracking hazardous.',
      solution: 'Conducted a structured dual thermal-multispectral drone mapping campaign.',
      results: 'Mapped shallow drainage paths and identified three previously unrecorded cold-spring pools.'
    }
  }
};

export default function MethodPage() {
  const { currentRoute, navigateTo } = useContext(AppContext);
  const data = METHOD_DATA[currentRoute];

  if (!data) {
    return (
      <div className="container" style={{ padding: '8rem 2rem', textAlignment: 'center' }}>
        <h2 className="text-danger">Method Page Not Found</h2>
        <button onClick={() => navigateTo('home')} className="btn btn-primary" style={{ marginTop: '2rem' }}>
          Return to Home
        </button>
      </div>
    );
  }

  return (
    <div className="client-page page-layout">
      {/* Sector Hero Banner - Centered layout */}
      <section className="client-hero centered" style={{ background: data.bannerGradient }}>
        <div className="container">
          <button onClick={() => navigateTo('home')} className="back-btn">
            <ArrowLeft size={16} /> Back to Homepage
          </button>
          
          <div className="client-hero-content animate-fade-in">
            <span className="hero-badge">{data.badge}</span>
            <div className="hero-title-wrapper">
              {data.icon}
              <h1 className="hero-title">{data.title}</h1>
            </div>
            <p className="hero-subtitle">{data.overview}</p>
            <button onClick={() => navigateTo('contact')} className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
              Inquire Now <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Why Us section */}
      <section className="client-benefits-section">
        <div className="container">
          <div className="section-header text-center">
            <h2 className="section-title">Why Use This Method</h2>
            <p className="section-subtitle">Key advantages of utilizing this telemetry and data acquisition protocol.</p>
          </div>

          <div className="benefits-grid">
            {data.benefits.map((benefit, idx) => (
              <div key={idx} className="benefit-card card">
                <div className="benefit-num">0{idx + 1}</div>
                <h3 className="benefit-card-title">{benefit.title}</h3>
                <p className="benefit-card-desc">{benefit.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services and Applications Split */}
      <section className="client-services-section">
        <div className="container">
          <div className="services-apps-grid">
            {/* Services List */}
            <div className="services-column">
              <h2 className="section-title">Method Capabilities</h2>
              <div className="services-list-wrapper">
                {data.services.map((srv, idx) => (
                  <div key={idx} className="sector-service-item">
                    <div className="service-header">
                      <Zap size={18} className="service-item-icon" />
                      <h4>{srv.name}</h4>
                    </div>
                    <p>{srv.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Applications List */}
            <div className="apps-column card">
              <h3 className="apps-title">Common Deployment Scenarios</h3>
              <ul className="apps-list">
                {data.applications.map((app, idx) => (
                  <li key={idx}>
                    <CheckCircle2 size={18} className="app-list-icon" />
                    <span>{app}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div style={{ marginTop: '3rem', borderTop: '1px solid rgba(0,86,179,0.08)', paddingTop: '2rem', display: 'flex', justifyContent: 'center' }}>
            <button onClick={() => navigateTo('contact')} className="btn btn-secondary">
              Inquire Now <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* Case Study Section */}
      <section className="sector-case-study-section">
        <div className="container">
          <div className="case-study-container card">
            <div className="case-study-header">
              <span className="case-badge">Field Trial & Case File</span>
              <h2>{data.caseStudy.title}</h2>
            </div>
            
            <div className="case-study-grid">
              <div className="case-step">
                <div className="step-tag challenge">The Challenge</div>
                <p>{data.caseStudy.challenge}</p>
              </div>

              <div className="case-step">
                <div className="step-tag solution">Our Solution</div>
                <p>{data.caseStudy.solution}</p>
              </div>

              <div className="case-step">
                <div className="step-tag results">Results & Impact</div>
                <p>{data.caseStudy.results}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="client-cta-section">
        <div className="container">
          <div className="client-cta card text-center">
            <h2>Ready to plan a {data.title} sweep?</h2>
            <p>Define your bounds, target depth, and environmental variables in our guided inquiry portal.</p>
            <button onClick={() => navigateTo('contact')} className="btn btn-primary">
              Inquire Now <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
