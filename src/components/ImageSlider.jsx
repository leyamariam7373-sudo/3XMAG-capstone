import React, { useState, useRef, useEffect } from 'react';
import { Layers, Scan, Sliders } from 'lucide-react';

export default function ImageSlider() {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef(null);

  const handleMove = (clientX) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const position = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(position);
  };

  const handleTouchMove = (e) => {
    if (!isDragging) return;
    if (e.touches && e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  };

  const handleMouseMove = (e) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  };

  useEffect(() => {
    const handleMouseUp = () => setIsDragging(false);
    
    if (isDragging) {
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('touchend', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
    }

    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchend', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [isDragging]);

  return (
    <div className="image-slider-component">
      <div className="slider-meta">
        <div>
          <h4 className="slider-title">UAV Imagery Analytics Engine</h4>
          <p className="slider-desc">Compare raw aerial orthophotos with processed LiDAR forest canopy height models.</p>
        </div>
        <div className="slider-labels">
          <span className="slider-label raw">Raw Imagery</span>
          <span className="slider-label processed">LiDAR Height Model</span>
        </div>
      </div>

      <div 
        ref={containerRef} 
        className="slider-container"
        onMouseDown={() => setIsDragging(true)}
        onTouchStart={() => setIsDragging(true)}
      >
        {/* Under Image: Raw UAV */}
        <img 
          src="/uav_raw.jpg" 
          alt="Raw UAV Orthophoto" 
          className="slider-image raw-img" 
          draggable="false"
        />

        {/* Over Image: Processed LiDAR */}
        <div 
          className="slider-image-overlay"
          style={{ clipPath: `polygon(0 0, ${sliderPosition}% 0, ${sliderPosition}% 100%, 0 100%)` }}
        >
          <img 
            src="/uav_processed.jpg" 
            alt="Processed LiDAR Model" 
            className="slider-image processed-img" 
            draggable="false"
          />
        </div>

        {/* Divider Handle */}
        <div 
          className="slider-divider"
          style={{ left: `${sliderPosition}%` }}
        >
          <div className="slider-line"></div>
          <div className="slider-button">
            <Sliders size={18} className="slider-btn-icon" />
          </div>
        </div>

        {/* Active scan line overlay indicator */}
        <div className="scan-line-overlay"></div>
      </div>

      <div className="slider-instructions">
        <Scan size={14} className="inst-icon" />
        <span>Drag the slider handle left and right to inspect processed data resolution and canopy extraction details.</span>
      </div>
    </div>
  );
}
