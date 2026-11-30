import React, { useState } from 'react';
import { Calendar, CheckCircle2, ChevronRight, Clock, ShieldCheck, Zap } from 'lucide-react';
import { useContent } from '../content/useContent';
import { TIMELINE_COUNT } from '../content/siteContentSchema.js';

export default function TimelineVisualizer() {
  const [activeStep, setActiveStep] = useState(1);

  const c = useContent();
  const STEPS = Array.from({ length: TIMELINE_COUNT }, (_, i) => {
    const k = (name) => c.text(`procedures.step${i + 1}_${name}`);
    return {
      id: i + 1,
      title: k('title'),
      duration: k('duration'),
      status: k('status'),
      summary: k('summary'),
      details: { teamAction: k('team'), clientAction: k('client'), outputs: c.lines(`procedures.step${i + 1}_outputs`) },
    };
  });

  const currentStep = STEPS.find(s => s.id === activeStep);

  return (
    <div className="timeline-visualizer-component">
      <div className="timeline-header">
        <h4 className="timeline-title">{c.text('procedures.timeline_title')}</h4>
        <p className="timeline-desc">{c.text('procedures.timeline_desc')}</p>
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

        <h3 className="content-step-title">{c.text('procedures.step_word')} {currentStep.id}: {currentStep.title}</h3>
        <p className="content-step-summary">{currentStep.summary}</p>

        <div className="content-details-grid">
          <div className="details-col">
            <h5 className="details-col-title">{c.text('procedures.team_heading')}</h5>
            <p className="details-col-text">{currentStep.details.teamAction}</p>
          </div>
          <div className="details-col">
            <h5 className="details-col-title">{c.text('procedures.client_heading')}</h5>
            <p className="details-col-text">{currentStep.details.clientAction}</p>
          </div>
        </div>

        <div className="outputs-section">
          <h5 className="outputs-title">{c.text('procedures.outputs_heading')}</h5>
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
