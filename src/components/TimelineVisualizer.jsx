import React, { useState } from 'react';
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
    <div className="proc-timeline">
      <div className="section-header">
        <h2 className="section-title">{c.text('procedures.timeline_title')}</h2>
        <p className="section-subtitle">{c.text('procedures.timeline_desc')}</p>
      </div>

      {/* The milestones, side by side */}
      <div className="proc-steps">
        {STEPS.map((step) => (
          <button
            key={step.id}
            type="button"
            aria-pressed={step.id === activeStep}
            onClick={() => setActiveStep(step.id)}
            className={`proc-step${step.id === activeStep ? ' active' : ''}`}
          >
            <span>{step.duration}</span>
            <strong>{step.title}</strong>
          </button>
        ))}
      </div>

      {/* The chosen milestone */}
      <div className="proc-detail animate-fade-in" key={currentStep.id}>
        <h3>{c.text('procedures.step_word')} {currentStep.id}: {currentStep.title}</h3>
        {currentStep.status && <p className="proc-meta">{currentStep.status}</p>}
        <p>{currentStep.summary}</p>

        <div className="proc-columns">
          <div>
            <h4>{c.text('procedures.team_heading')}</h4>
            <p>{currentStep.details.teamAction}</p>
          </div>
          <div>
            <h4>{c.text('procedures.client_heading')}</h4>
            <p>{currentStep.details.clientAction}</p>
          </div>
          <div>
            <h4>{c.text('procedures.outputs_heading')}</h4>
            <ul>
              {currentStep.details.outputs.map((out) => <li key={out}>{out}</li>)}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
