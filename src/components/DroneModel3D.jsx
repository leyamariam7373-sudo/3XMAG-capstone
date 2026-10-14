import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const MODEL_VIEWS = [
  {
    title: 'Aircraft Overview',
    description: 'A complete three-quarter perspective highlighting the autonomous stealth composite airframe.',
    position: [9, 4.5, 10.5],
    target: [0, -0.04, -0.66],
  },
  {
    title: 'Side Profile',
    description: 'A lateral profile showcasing aerodynamic surface lines and sensor boom mounts.',
    position: [16, 2.5, -0.66],
    target: [0, -0.04, -0.66],
  },
  {
    title: 'Top Overview',
    description: 'Elevated vertical view displaying wingspan geometry and solar-assisted surface panels.',
    position: [0, 18, -0.5],
    target: [0, -0.04, -0.66],
  },
  {
    title: 'Forward Sensor Array',
    description: 'Close-up on forward optical, thermal, and obstacle-avoidance LiDAR sensors.',
    position: [5.5, 2.2, 10],
    target: [0, 0, 1.8],
  },
  {
    title: 'Payload Bay',
    description: 'Specialized modular bay housing triaxial magnetometer array and telemetry electronics.',
    position: [3.2, -0.42, 3.15],
    target: [2.7, -0.45, 1.75],
  },
  {
    title: 'Rear Propulsion',
    description: 'Low-noise vector propulsion units designed for minimum acoustic and EMI emission.',
    position: [-4.5, 2.5, -11],
    target: [0, 0, -3],
  },
  {
    title: 'Air Thermal Vents',
    description: 'Passive heat dissipation channels isolating onboard processing units during long sweeps.',
    position: [-6.2, 0.9, 2.6],
    target: [-4.2, 0.35, 1.15],
  },
];

const getResponsiveCameraPosition = (position, target, isMobile) => {
  if (!isMobile) {
    return position;
  }

  const distanceMultiplier = 1.4;

  const x = target[0] + (position[0] - target[0]) * distanceMultiplier;
  const y = target[1] + (position[1] - target[1]) * distanceMultiplier;
  const z = target[2] + (position[2] - target[2]) * distanceMultiplier;

  return [x, y, z];
};

export default function DroneModel3D() {
  const containerRef = useRef(null);
  const [currentViewIndex, setCurrentViewIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsTargetRef = useRef(new THREE.Vector3());
  const destPosRef = useRef(new THREE.Vector3());
  const destTargetRef = useRef(new THREE.Vector3());

  const currentView = MODEL_VIEWS[currentViewIndex];

  // Update camera target destinations when view index changes
  useEffect(() => {
  const position = getResponsiveCameraPosition(
      currentView.position,
      currentView.target,
      isMobile
    );

    destPosRef.current.set(...position);
    destTargetRef.current.set(...currentView.target);
  }, [currentViewIndex, currentView, isMobile]);

  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height =  containerRef.current.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050505);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 200);
    const initialPosition = getResponsiveCameraPosition(
      MODEL_VIEWS[0].position,
      MODEL_VIEWS[0].target,
      window.innerWidth <= 768
    );
    camera.position.set(...initialPosition);
    cameraRef.current = camera;
    controlsTargetRef.current.set(...MODEL_VIEWS[0].target);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    containerRef.current.replaceChildren(renderer.domElement);

    // Studio Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(7, 8, 8);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe8efff, 1.5);
    fillLight.position.set(-7, 4, 5);
    scene.add(fillLight);

    const rearLight = new THREE.DirectionalLight(0xdce8ff, 1.2);
    rearLight.position.set(0, 4, -9);
    scene.add(rearLight);

    // Load Model
    const loader = new GLTFLoader();
    loader.load(
      '/models/AirCraft.glb',
      (gltf) => {
        const model = gltf.scene;
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        scene.add(model);
        setIsLoading(false);
      },
      undefined,
      (err) => {
        console.error('Error loading 3D model:', err);
        setLoadError('Failed to load 3D model.');
        setIsLoading(false);
      }
    );

    // Ground plane for shadow
    const groundGeo = new THREE.PlaneGeometry(40, 40);
    const groundMat = new THREE.ShadowMaterial({ opacity: 0.3 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.7;
    ground.receiveShadow = true;
    scene.add(ground);

    // Animation Loop (smooth dampening)
    let animationFrameId;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();

      // Smooth camera position dampening
      camera.position.x += (destPosRef.current.x - camera.position.x) * 4 * delta;
      camera.position.y += (destPosRef.current.y - camera.position.y) * 4 * delta;
      camera.position.z += (destPosRef.current.z - camera.position.z) * 4 * delta;

      // Smooth lookAt target dampening
      controlsTargetRef.current.x += (destTargetRef.current.x - controlsTargetRef.current.x) * 4 * delta;
      controlsTargetRef.current.y += (destTargetRef.current.y - controlsTargetRef.current.y) * 4 * delta;
      controlsTargetRef.current.z += (destTargetRef.current.z - controlsTargetRef.current.z) * 4 * delta;

      camera.lookAt(controlsTargetRef.current);
      renderer.render(scene, camera);
    };

    animate();

    // Handle Resize
    const handleResize = () => {
      if (!containerRef.current) return;

      const width = containerRef.current.clientWidth;
      const height = containerRef.current.clientHeight;

      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      renderer.setSize(width, height);

      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  const handleNext = () => {
    setCurrentViewIndex((prev) => (prev === MODEL_VIEWS.length - 1 ? 0 : prev + 1));
  };

  const handlePrev = () => {
    setCurrentViewIndex((prev) => (prev === 0 ? MODEL_VIEWS.length - 1 : prev - 1));
  };

  return (
    <div className="drone-model-layout">
      
      {/* 3D Canvas Area */}
      <div className="drone-viewer">
        {isLoading && (
          <div style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-tertiary)',
            fontFamily: 'var(--font-body)',
            fontSize: '0.85rem',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            zIndex: 5,
          }}>
            Loading 3D Aircraft Model...
          </div>
        )}

        {loadError && (
          <div style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--danger)',
            fontSize: '0.85rem',
            zIndex: 5,
          }}>
            {loadError}
          </div>
        )}

        <div ref={containerRef} className="drone-canvas"/>

        {/* View Nav Arrows */}
        <button
          onClick={handlePrev}
          aria-label="Previous view"
          style={{
            position: 'absolute',
            top: '50%',
            left: '20px',
            transform: 'translateY(-50%)',
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            border: '1px solid var(--border-strong)',
            background: 'rgba(0, 0, 0, 0.7)',
            color: '#ffffff',
            fontSize: '1.2rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
            transition: 'all 0.15s ease',
          }}
        >
          ←
        </button>

        <button
          onClick={handleNext}
          aria-label="Next view"
          style={{
            position: 'absolute',
            top: '50%',
            right: '20px',
            transform: 'translateY(-50%)',
            width: '44px',
            height: '44px',
            borderRadius: '50%',
            border: '1px solid var(--border-strong)',
            background: 'rgba(0, 0, 0, 0.7)',
            color: '#ffffff',
            fontSize: '1.2rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10,
            transition: 'all 0.15s ease',
          }}
        >
          →
        </button>

        {/* Progress Dots */}
        <div style={{
          position: 'absolute',
          bottom: '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: '8px',
          zIndex: 10,
        }}>
          {MODEL_VIEWS.map((v, i) => (
            <button
              key={v.title}
              onClick={() => setCurrentViewIndex(i)}
              style={{
                width: '28px',
                height: '3px',
                border: 'none',
                background: currentViewIndex === i ? '#ffffff' : '#333333',
                cursor: 'pointer',
                padding: 0,
                transition: 'background 0.15s ease',
              }}
            />
          ))}
        </div>
      </div>

      {/* Side Information Panel */}
      <div className="drone-info-panel">
        
        <div style={{
          fontFamily: 'var(--font-body)',
          fontSize: '0.68rem',
          fontWeight: 600,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: 'var(--text--secondary)',
          marginBottom: '1rem',
        }}>
          MODEL VIEW {currentViewIndex + 1}
        </div>

        <h3 style={{
          fontFamily: 'var(--font-display)',
          fontSize: '1.8rem',
          fontWeight: 800,
          color: '#ffffff',
          textTransform: 'uppercase',
          lineHeight: 1.05,
          marginBottom: '1rem',
        }}>
          {currentView.title}
        </h3>

        <p style={{
          fontFamily: 'var(--font-body)',
          fontSize: '0.88rem',
          color: 'var(--text-secondary)',
          lineHeight: 1.6,
          margin: 0,
        }}>
          {currentView.description}
        </p>

        <div style={{
          marginTop: '2.5rem',
          fontFamily: 'var(--font-display)',
          fontSize: '1.4rem',
          fontWeight: 700,
          color: '#ffffff',
        }}>
          {String(currentViewIndex + 1).padStart(2, '0')}
          <span style={{ color: 'var(--text-tertiary)', margin: '0 6px' }}>/</span>
          {String(MODEL_VIEWS.length).padStart(2, '0')}
        </div>
      </div>
    </div>
  );
}
