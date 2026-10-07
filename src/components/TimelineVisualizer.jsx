import React, { useState } from 'react';
import { Calendar, CheckCircle2, ChevronRight, Clock, ShieldCheck, Zap } from 'lucide-react';

const STEPS = [
  {
    id: 1,
    title: 'Inquiry & Intake',
    duration: 'Day 1-3',
    status: 'Client Action',
    summary: 'Submit project requirements, industry details, locations, and existing datasets.',
    details: {
      teamAction: 'Technical intake review. Check airspace restrictions, regional weather patterns, and historical magnetic/geological reports.',
      clientAction: 'Complete the interactive Project Inquiry form and provide coordinate bounds or shapefiles.',
      outputs: ['Preliminary flight feasibility report', 'Cost estimates and proposed scope options']
    }
  },
  {
    id: 2,
    title: 'Scoping & Planning',
    duration: 'Week 1',
    status: 'Joint Collaboration',
    summary: 'Align on specific sensor suites, resolutions, flight parameters, and schedule.',
    details: {
      teamAction: 'Conduct drone flight path planning, select sensors (magnetometer, LIDAR, multispectral), and apply for flight waivers if needed.',
      clientAction: 'Review and approve project scope, timeline, and security authorizations.',
      outputs: ['Project agreement contract', 'Detailed operations plan & safety matrix']
    }
  },
  {
    id: 3,
    title: 'Data Collection / Field Operations',
    duration: 'Week 2-3',
    status: '3XMAG Field Team',
    summary: 'Deploy professional UAV pilots and technical crews to run high-resolution aerial scans.',
    details: {
      teamAction: 'Execute low-altitude autonomous flight grids. Perform daily calibration checks, base-station monitoring, and raw backup.',
      clientAction: 'Provide site access permissions (or clear coordinate clearance for restricted military ranges).',
      outputs: ['Raw sensor logs', 'Raw aerial orthophoto blocks', 'Base station correction logs']
    }
  },
  {
    id: 4,
    title: 'Processing & Analytics',
    duration: 'Week 4',
    status: '3XMAG Processing Lab',
    summary: 'Filter noise, align sensor logs, build elevation models, and extract subsurface magnetic fields.',
    details: {
      teamAction: 'Perform flight orthorectification, point cloud cleaning, diurnal magnetic correction, and subsurface anomaly extraction.',
      clientAction: 'Optional review of preliminary elevation mesh or raw magnetics outline.',
      outputs: ['Digital Elevation Model (DEM)', 'Magnetic anomaly contour maps', 'Subsurface structural models']
    }
  },
  {
    id: 5,
    title: 'Insights Delivery',
    duration: 'Week 5',
    status: 'Final Delivery',
    summary: 'Transfer high-precision analysis reports and production-ready CAD/GIS assets.',
    details: {
      teamAction: 'Host final technical presentation. Deliver geotagged spatial files, magnetic maps, and forestry inventory indexes.',
      clientAction: 'Integrate 3XMAG files into internal geological databases, engineering models, or surveillance software.',
      outputs: ['Comprehensive analysis PDF report', 'Production GIS files (Shapefile, GeoTIFF, LAS point cloud)']
    }
  }
];

export default function TimelineVisualizer() {
  const [activeStep, setActiveStep] = useState(1);

  const currentStep = STEPS.find(s => s.id === activeStep);

  return (
    <div className="timeline-visualizer-component">
      <div className="timeline-header">
        <h4 className="timeline-title">Project Delivery Timeline</h4>
        <p className="timeline-desc">Click on individual milestones to see operational dependencies, client involvement, and deliverables.</p>
      </div>

      {/* Timeline Nav Bar */}
      <div className="timeline-nav">
        {STEPS.map((step, idx) => {
          const isSelected = step.id === activeStep;
          const isPassed = step.id < activeStep;
          return (
            <React.Fragment key={step.id}>
              <button
                onClick={() => setActiveStep(step.id)}
                className={`timeline-nav-item ${isSelected ? 'active' : ''} ${isPassed ? 'completed' : ''}`}
              >
                <div className="step-num">
                  {isPassed ? <CheckCircle2 size={16} /> : step.id}
                </div>
                <div className="step-nav-label">
                  <span className="step-nav-title">{step.title}</span>
                  <span className="step-nav-duration">{step.duration}</span>
                </div>
              </button>
              {idx < STEPS.length - 1 && (
                <div className="timeline-connector">
                  <ChevronRight size={16} className="connector-icon" />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Active Step Details */}
      <div className="timeline-content-card animate-fade-in">
        <div className="card-top-bar">
          <div className="info-badge duration">
            <Clock size={14} />
            <span>{currentStep.duration}</span>
          </div>
          <div className="info-badge status">
            <Zap size={14} />
            <span>{currentStep.status}</span>
          </div>
        </div>

        <h3 className="content-step-title">Step {currentStep.id}: {currentStep.title}</h3>
        <p className="content-step-summary">{currentStep.summary}</p>

        <div className="content-details-grid">
          <div className="details-col">
            <h5 className="details-col-title">What 3XMAG Does</h5>
            <p className="details-col-text">{currentStep.details.teamAction}</p>
          </div>
          <div className="details-col">
            <h5 className="details-col-title">What is Required from You</h5>
            <p className="details-col-text">{currentStep.details.clientAction}</p>
          </div>
        </div>

        <div className="outputs-section">
          <h5 className="outputs-title">Deliverables & Outputs</h5>
          <div className="outputs-list">
            {currentStep.details.outputs.map((out, idx) => (
              <span key={idx} className="output-tag">
                <ShieldCheck size={14} className="tag-icon" />
                {out}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
