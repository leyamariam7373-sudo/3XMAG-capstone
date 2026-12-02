import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import './DroneModel3D.css';
import { VIEWER_KEY_BY_TEXT, viewerKey } from '../content/viewerText.js';
import { useContent } from '../content/useContent';

// Pre-computed flight points along line north_m = -14 from synthetic_survey.csv
const FLIGHT_POINTS = [
  [-44, 18.489, -0.531], [-42, 18.727, -0.413], [-40, 18.976, -0.262], [-38, 19.218, -0.074],
  [-36, 19.437, 0.157], [-34, 19.617, 0.434], [-32, 19.732, 0.762], [-30, 19.679, 1.137],
  [-28, 19.271, 1.542], [-26, 18.842, 2.042], [-24, 18.989, 2.742], [-22, 19.235, 3.579],
  [-20, 19.148, 4.523], [-18, 18.895, 5.632], [-16, 18.611, 6.951], [-14, 18.329, 8.51],
  [-12, 18.067, 10.329], [-10, 17.837, 12.412], [-8, 17.652, 14.735], [-6, 17.518, 17.24],
  [-4, 17.438, 19.826], [-2, 17.41, 22.357], [0, 17.43, 24.668], [2, 17.488, 26.596],
  [4, 17.574, 28.006], [6, 17.675, 28.811], [8, 17.778, 28.986], [10, 17.872, 28.568],
  [12, 17.946, 27.633], [14, 17.991, 26.285], [16, 18.002, 24.633], [18, 17.978, 22.781],
  [20, 17.919, 20.821], [22, 17.829, 18.826], [24, 17.717, 16.857], [26, 17.591, 14.958],
  [28, 17.461, 13.161], [30, 17.34, 11.487], [32, 17.236, 9.946], [34, 17.161, 8.543],
  [36, 17.121, 7.276], [38, 17.12, 6.143], [40, 17.162, 5.138], [42, 17.243, 4.253],
  [44, 17.359, 3.48]
];

// Simulated flight playback duration (seconds) and time formatter
const TOTAL_FLIGHT_DURATION = 16;
const formatTime = (timeInSeconds) => {
  const clamped = Math.max(0, Math.min(TOTAL_FLIGHT_DURATION, Number(timeInSeconds) || 0));
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  return mins + ':' + secs.toString().padStart(2, '0');
};

const LAYER_CONFIG = {
  terrain: ['Terrain', 'Topography', 'Surface_Assets', 'Context'],
  survey: ['Survey_Lines', 'Survey_Profile', 'UAV', 'Reference_Station'],
  magnetic: ['Magnetic_Data'],
  targets: ['Interpreted_Targets'],
  geology: ['Geology', 'Structural_Framework']
};

const STEPS = [
  {
    id: 'overview',
    metrics: [
      { value: '100 × 84', label: 'metres of terrain' },
      { value: '3D', label: 'survey to subsurface' }
    ],
    pos: [148, 111, 178],
    target: [0, -4, 0],
    layers: { terrain: true, survey: true, magnetic: true, targets: true, geology: true },
    hotspot: null,
    hotspotLabel: '',
    viewLabel: '100 × 84 m · Synthetic site',
    fallbackImage: '/models/fallback_hero.png'
  },
  {
    id: 'terrain',
    metrics: [
      { value: '100 × 84', label: 'metres · local frame' },
      { value: '1 m', label: 'minor contour interval' }
    ],
    pos: [-105, 87, 113],
    target: [-16, 2, 0],
    layers: { terrain: true, survey: false, magnetic: false, targets: false, geology: true },
    hotspot: [-32, 7, -18],
    hotspotLabel: 'SCANNED ROCK OUTCROP',
    viewLabel: '100 × 84 m · Synthetic site',
    fallbackImage: '/models/fallback_surface.png'
  },
  {
    id: 'acquisition',
    metrics: [
      { value: '15 m', label: 'modeled sensor AGL' },
      { value: 'P01', label: 'selected survey line' }
    ],
    pos: [-43, 37, 42],
    target: [-24, 21, 14],
    layers: { terrain: true, survey: true, magnetic: false, targets: false, geology: false },
    hotspot: [-24, 19, 14],
    hotspotLabel: 'SUSPENDED MAGNETOMETER',
    viewLabel: 'Sensor +15 m AGL · P01',
    fallbackImage: '/models/fallback_payload.png'
  },
  {
    id: 'response',
    metrics: [
      { value: '−4.3 to +29.2', label: 'calculated ΔT · nT' },
      { value: '2 m', label: 'map sample spacing' }
    ],
    pos: [81, 157, 105],
    target: [12, -1, -3],
    layers: { terrain: true, survey: false, magnetic: true, targets: false, geology: true },
    hotspot: [20, 6, -18],
    hotspotLabel: 'CALCULATED MAGNETIC RESPONSE',
    viewLabel: 'Total-field anomaly · nT',
    fallbackImage: '/models/fallback_hero.png'
  },
  {
    id: 'targets',
    metrics: [
      { value: '0.025', label: 'T01 susceptibility · SI' },
      { value: '0.050', label: 'T02 susceptibility · SI' }
    ],
    pos: [62, 13, 94],
    target: [8, -13, 12],
    layers: { terrain: true, survey: false, magnetic: false, targets: true, geology: true },
    hotspot: [8, -8, 25],
    hotspotLabel: 'T01 / EXTENDED SOURCE',
    viewLabel: 'Illustrative source envelopes',
    fallbackImage: '/models/fallback_hero.png'
  },
  {
    id: 'interpretation',
    metrics: [
      { value: '911', label: 'source cells modeled' },
      { value: '2 m', label: 'computational cell size' }
    ],
    pos: [148, 111, 178],
    target: [0, -4, 0],
    layers: { terrain: true, survey: true, magnetic: true, targets: true, geology: true },
    hotspot: null,
    hotspotLabel: '',
    viewLabel: '100 × 84 m · Synthetic site',
    fallbackImage: '/models/fallback_hero.png'
  }
];

// The headline format used in the content editor: a new line breaks the line, *asterisks* are italic.
// Rendered as React elements, so editable text is never injected as HTML.
function Headline({ value }) {
  return value.split('\n').map((line, i) => (
    <React.Fragment key={i}>
      {i > 0 && <br />}
      {line.split(/\*([^*]+)\*/).map((part, j) => (j % 2 ? <em key={j}>{part}</em> : part))}
    </React.Fragment>
  ));
}

const FALLBACK_KEYS = {
  '/models/fallback_hero.png': 'hardware.viewer.fallback_hero',
  '/models/fallback_surface.png': 'hardware.viewer.fallback_surface',
  '/models/fallback_payload.png': 'hardware.viewer.fallback_payload',
};

// Each step shows its own backup picture; the later steps have their own boxes in the editor.
const FALLBACK_BY_STEP = {
  response: 'hardware.viewer.fallback_response',
  targets: 'hardware.viewer.fallback_targets',
  interpretation: 'hardware.viewer.fallback_interpretation',
};

export default function DroneModel3D() {
  const c = useContent();
  // the viewer's own wording, replaced by whatever is saved in Website Content
  const say = (english) => (VIEWER_KEY_BY_TEXT[english] ? c.text(VIEWER_KEY_BY_TEXT[english]) : english);
  const figure = (name) => c.text(viewerKey(name));
  const containerRef = useRef(null);
  const wrapperRef = useRef(null);

  // Experience state
  const [stepIndex, setStepIndex] = useState(0);
  const [isActivated, setIsActivated] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [isFallback, setIsFallback] = useState(false);
  const [viewStatusText, setViewStatusText] = useState('3D PREVIEW / READY TO ACTIVATE');

  // Layers and controls
  const [layers, setLayers] = useState({
    terrain: true,
    survey: true,
    magnetic: true,
    targets: true,
    geology: true
  });
  const [shellOpacity, setShellOpacity] = useState(1.0);
  const [layersPanelOpen, setLayersPanelOpen] = useState(false);

  // Hotspot overlay
  const [hotspotVisible, setHotspotVisible] = useState(false);
  const [hotspotLabel, setHotspotLabel] = useState('');
  const [hotspotScreenPos, setHotspotScreenPos] = useState({ x: 0, y: 0, flipped: false });

  // Step 5 specific state
  const [selectedTarget, setSelectedTarget] = useState('T01');

  // Step 3 flight replay state
  const [isFlightReplaying, setIsFlightReplaying] = useState(false);
  const [flightProgress, setFlightProgress] = useState(0);

  // Modal and fullscreen
  const [notesModalOpen, setNotesModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Three.js internal references
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const controlsRef = useRef(null);
  const modelRef = useRef(null);
  const uavMeshRef = useRef(null);
  const origMaterialsRef = useRef(new WeakMap());
  const layerGroupsRef = useRef({});
  const cameraTweenRef = useRef(null);
  const hotspotWorldPosRef = useRef(null);
  const flightAnimRef = useRef({ active: false, progress: 0, lastTime: 0 });
  const isScrubbingRef = useRef(false);
  const userInteractedRef = useRef(false);
  const stepIndexRef = useRef(0);
  const pendingStepRef = useRef(null);
  const pendingTransitionTimerRef = useRef(null);

  const currentStep = STEPS[stepIndex];

  // Helper to sync layer visibility to 3D objects
  const applyLayerVisibility = useCallback((currentLayers) => {
    if (!layerGroupsRef.current) return;
    for (const [layerName, objects] of Object.entries(layerGroupsRef.current)) {
      const isVisible = Boolean(currentLayers[layerName]);
      for (const obj of objects) {
        obj.visible = isVisible;
      }
    }
    // Also toggle Target label objects
    if (modelRef.current) {
      for (const name of ['Target_01_Label', 'Target_02_Label']) {
        const obj = modelRef.current.getObjectByName(name);
        if (obj) obj.visible = Boolean(currentLayers.targets);
      }
    }
  }, []);

  // Helper to adjust shell opacity
  const applyShellOpacity = useCallback((opacity) => {
    if (!modelRef.current) return;
    modelRef.current.traverse((child) => {
      if (child.isMesh && /Geology|Interpreted_Geological/.test(child.name)) {
        const orig = origMaterialsRef.current.get(child.material);
        if (orig) {
          child.material.opacity = orig.opacity * opacity;
          child.material.transparent = true;
          child.material.depthWrite = false;
        }
      }
    });
  }, []);

  // Camera smooth tweening trigger
  const setCameraDestination = useCallback((posArr, targetArr, instant = false) => {
    if (!cameraRef.current || !controlsRef.current) return;

    const toPos = new THREE.Vector3(...posArr);
    const toTarget = new THREE.Vector3(...targetArr);

    // Responsive aspect ratio compensation: widen distance on narrower viewports
    const aspect = cameraRef.current.aspect || 1;
    toPos.sub(toTarget).multiplyScalar(Math.max(1, 1.25 / aspect)).add(toTarget);

    if (instant) {
      cameraRef.current.position.copy(toPos);
      controlsRef.current.target.copy(toTarget);
      controlsRef.current.update();
      cameraTweenRef.current = null;
    } else {
      cameraTweenRef.current = {
        from: cameraRef.current.position.clone(),
        to: toPos,
        fromTarget: controlsRef.current.target.clone(),
        toTarget: toTarget,
        start: performance.now(),
        duration: 1400
      };
    }
  }, []);

  // Update aircraft position and hotspot coordinates based on timeline progress (0 to 1)
  const updateFlightPosition = useCallback((t) => {
    if (!uavMeshRef.current || !FLIGHT_POINTS.length) return;
    const clampedT = Math.max(0, Math.min(1, t));
    const u = clampedT * (FLIGHT_POINTS.length - 1);
    const baseIdx = Math.min(Math.floor(u), FLIGHT_POINTS.length - 2);
    const frac = u - baseIdx;
    const p1 = FLIGHT_POINTS[baseIdx];
    const p2 = FLIGHT_POINTS[baseIdx + 1];

    const x = p1[0] + (p2[0] - p1[0]) * frac;
    const y = p1[1] + (p2[1] - p1[1]) * frac;

    const refPt = FLIGHT_POINTS.find((pt) => pt[0] === -24) || FLIGHT_POINTS[10];
    const offsetVec = new THREE.Vector3(x + 24, y - refPt[1], 0);

    if (uavMeshRef.current.parent) {
      const parentQuat = new THREE.Quaternion();
      uavMeshRef.current.parent.getWorldQuaternion(parentQuat);
      offsetVec.applyQuaternion(parentQuat.invert());
    }
    uavMeshRef.current.position.copy(offsetVec);

    hotspotWorldPosRef.current = new THREE.Vector3(x, y, 14);
  }, []);

  // Pause simulated flight (preserves progress and aircraft position without resetting)
  const pauseFlight = useCallback(() => {
    flightAnimRef.current.active = false;
    setIsFlightReplaying(false);
  }, []);

  // Reset simulated flight to original starting state
  const resetFlight = useCallback(() => {
    flightAnimRef.current.active = false;
    flightAnimRef.current.progress = 0;
    flightAnimRef.current.lastTime = 0;
    isScrubbingRef.current = false;
    setIsFlightReplaying(false);
    setFlightProgress(0);
    if (uavMeshRef.current) {
      uavMeshRef.current.position.set(0, 0, 0);
      uavMeshRef.current.rotation.set(0, 0, 0);
    }
    const acquireStep = STEPS[2];
    if (acquireStep && acquireStep.hotspot) {
      hotspotWorldPosRef.current = new THREE.Vector3(...acquireStep.hotspot);
      setHotspotLabel(acquireStep.hotspotLabel);
    }
  }, []);

  // Explicit restart action (resets playback only, preserving user camera position)
  const handleRestartFlight = useCallback(() => {
    resetFlight();
    userInteractedRef.current = true;
  }, [resetFlight]);

  // Go to specific step
  const goToStep = useCallback((newIdx, instant = false) => {
    if (newIdx < 0 || newIdx >= STEPS.length) return;

    if (pendingTransitionTimerRef.current) {
      clearTimeout(pendingTransitionTimerRef.current);
      pendingTransitionTimerRef.current = null;
    }

    // Whenever leaving the Acquire view, automatically reset the simulated flight to its original starting state
    if (newIdx !== 2) {
      resetFlight();
    }

    userInteractedRef.current = false;
    setStepIndex(newIdx);
    stepIndexRef.current = newIdx;
    const step = STEPS[newIdx];

    // Reset layers for this step
    const nextLayers = { ...step.layers };
    setLayers(nextLayers);
    applyLayerVisibility(nextLayers);

    // Reset shell opacity
    setShellOpacity(1.0);
    applyShellOpacity(1.0);

    // If entering overview step, ensure UAV is at reference position
    if (newIdx === 0 && uavMeshRef.current) {
      uavMeshRef.current.position.set(0, 0, 0);
      uavMeshRef.current.rotation.set(0, 0, 0);
    }

    // Set hotspot position
    if (step.hotspot) {
      hotspotWorldPosRef.current = new THREE.Vector3(...step.hotspot);
      setHotspotLabel(step.hotspotLabel);
    } else {
      hotspotWorldPosRef.current = null;
      setHotspotLabel('');
    }

    // Tween camera
    setCameraDestination(step.pos, step.target, instant);

    // Reset step 5 target
    if (newIdx === 4) {
      setSelectedTarget('T01');
    }
  }, [applyLayerVisibility, applyShellOpacity, resetFlight, setCameraDestination]);

  // Main Three.js setup effect
  useEffect(() => {
    if (!isActivated) return;
    if (!containerRef.current) return;

    setIsLoading(true);
    setViewStatusText('LOADING 3D SCENE');

    // Check WebGL availability
    const checkWebGL = () => {
      try {
        const testCanvas = document.createElement('canvas');
        return Boolean(window.WebGLRenderingContext && (testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl')));
      } catch {
        return false;
      }
    };

    if (!checkWebGL()) {
      setIsFallback(true);
      setIsLoading(false);
      setViewStatusText('STATIC VIEW / 3D UNAVAILABLE');
      const targetStep = pendingStepRef.current;
      pendingStepRef.current = null;
      if (targetStep !== null && targetStep !== stepIndexRef.current) {
        goToStep(targetStep);
      }
      return;
    }

    const width = containerRef.current.clientWidth || 800;
    const height = containerRef.current.clientHeight || 560;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 1500);
    camera.position.set(...STEPS[0].pos);
    cameraRef.current = camera;

    // 3. Renderer
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
      });
    } catch (e) {
      console.error('WebGLRenderer initialization failed:', e);
      setIsFallback(true);
      setIsLoading(false);
      setViewStatusText('STATIC VIEW / 3D UNAVAILABLE');
      const targetStep = pendingStepRef.current;
      pendingStepRef.current = null;
      if (targetStep !== null && targetStep !== stepIndexRef.current) {
        goToStep(targetStep);
      }
      return;
    }

    const isMobile = window.innerWidth <= 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75));
    renderer.setSize(width, height);
    renderer.setClearColor(0x0b1318, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    rendererRef.current = renderer;

    containerRef.current.replaceChildren(renderer.domElement);

    // 4. Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...STEPS[0].target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 18;
    controls.maxDistance = 400;
    controls.maxPolarAngle = Math.PI * 0.87;
    controls.addEventListener('start', () => {
      cameraTweenRef.current = null;
      userInteractedRef.current = true;
    });
    controlsRef.current = controls;

    // 5. Environment & Lights
    try {
      const pmremGen = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      scene.environment = pmremGen.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmremGen.dispose();
      scene.environmentIntensity = 0.55;
    } catch (envErr) {
      console.warn('RoomEnvironment setup warning:', envErr);
    }

    const hemiLight = new THREE.HemisphereLight(0xc8e6ff, 0x243138, 1.6);
    scene.add(hemiLight);

    const dirLight1 = new THREE.DirectionalLight(0xfff1fa, 3.1);
    dirLight1.position.set(-50, 100, 80);
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0x9cc9f0, 2.1);
    dirLight2.position.set(80, 65, -60);
    scene.add(dirLight2);

    const dirLight3 = new THREE.DirectionalLight(0xffd5a1, 0.8);
    dirLight3.position.set(50, -5, 65);
    scene.add(dirLight3);

    // 6. GLTF Model Loading
    const loader = new GLTFLoader();
    loader.load(
      '/models/3XMAG_Magnetic_Survey.glb',
      (gltf) => {
        const model = gltf.scene;
        modelRef.current = model;
        scene.add(model);

        // Process materials and anisotropy
        model.traverse((child) => {
          if (child.isMesh) {
            child.material = child.material.clone();
            const mat = child.material;
            origMaterialsRef.current.set(mat, {
              opacity: mat.opacity,
              transparent: mat.transparent
            });
            if (mat.transparent) {
              mat.depthWrite = false;
            }
            if (mat.map) {
              const maxAniso = renderer.capabilities.getMaxAnisotropy();
              mat.map.anisotropy = Math.min(isMobile ? 4 : 8, maxAniso);
            }
          }
        });

        // Map layer group objects
        const groups = {};
        for (const [layerName, names] of Object.entries(LAYER_CONFIG)) {
          groups[layerName] = names
            .map((name) => model.getObjectByName(name))
            .filter(Boolean);
        }
        layerGroupsRef.current = groups;

        // Find UAV mesh
        uavMeshRef.current = model.getObjectByName('UAV');

        setIsLoading(false);
        setIsReady(true);
        setViewStatusText('INTERACTIVE 3D / READY');

        // Apply initial view for current step
        goToStep(stepIndexRef.current, true);

        // If a step was requested prior to viewer readiness, transition smoothly to it
        const targetStep = pendingStepRef.current;
        pendingStepRef.current = null;
        if (targetStep !== null && targetStep !== stepIndexRef.current) {
          pendingTransitionTimerRef.current = setTimeout(() => {
            goToStep(targetStep, false);
          }, 250);
        }
      },
      (xhr) => {
        if (xhr.total && xhr.total > 0) {
          setLoadProgress(Math.min(100, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      (err) => {
        console.error('Error loading 3D survey model:', err);
        setIsFallback(true);
        setIsLoading(false);
        setViewStatusText('STATIC VIEW / 3D UNAVAILABLE');
        const targetStep = pendingStepRef.current;
        pendingStepRef.current = null;
        if (targetStep !== null && targetStep !== stepIndexRef.current) {
          goToStep(targetStep);
        }
      }
    );

    // WebGL context lost handler
    const canvasDom = renderer.domElement;
    const handleContextLost = (e) => {
      e.preventDefault();
      console.warn('WebGL context lost');
      setIsFallback(true);
      setViewStatusText('STATIC VIEW / CONTEXT LOST');
    };
    canvasDom.addEventListener('webglcontextlost', handleContextLost);

    // 7. Animation Loop
    let animId;
    const animate = () => {
      animId = requestAnimationFrame(animate);

      // Camera tween
      if (cameraTweenRef.current) {
        const tween = cameraTweenRef.current;
        const elapsed = performance.now() - tween.start;
        const t = Math.min(elapsed / tween.duration, 1);
        const ease = t * t * (3 - 2 * t);
        camera.position.lerpVectors(tween.from, tween.to, ease);
        controls.target.lerpVectors(tween.fromTarget, tween.toTarget, ease);
        if (t >= 1) {
          cameraTweenRef.current = null;
        }
      }

      // UAV Flight replay animation (timeline-based, frame-rate independent)
      if (flightAnimRef.current.active && uavMeshRef.current && FLIGHT_POINTS.length) {
        const now = performance.now();
        if (!isScrubbingRef.current) {
          const dt = Math.min((now - flightAnimRef.current.lastTime) / 1000, 0.1);
          const nextProgress = Math.min(1, flightAnimRef.current.progress + (dt / TOTAL_FLIGHT_DURATION));
          flightAnimRef.current.progress = nextProgress;
          updateFlightPosition(nextProgress);
          setFlightProgress(nextProgress * 100);

          if (nextProgress >= 1) {
            flightAnimRef.current.active = false;
            setIsFlightReplaying(false);
          }
        }
        flightAnimRef.current.lastTime = now;
      }

      controls.update();

      // Hotspot screen projection
      if (hotspotWorldPosRef.current && containerRef.current) {
        const screenCoord = hotspotWorldPosRef.current.clone().project(camera);
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        const sx = (screenCoord.x * 0.5 + 0.5) * w;
        const sy = (-screenCoord.y * 0.5 + 0.5) * h;

        const isMobile = w < 768;
        const totalWidth = isMobile ? (w < 360 ? 125 : 150) : 195;
        const shouldFlip = sx + totalWidth > w - 10;

        const inBounds =
          screenCoord.z >= -1 &&
          screenCoord.z <= 1 &&
          sx >= 8 &&
          sx <= w - 8 &&
          sy >= (isMobile ? 32 : 40) &&
          sy <= (isMobile ? h - 30 : h - 40);

        if (inBounds) {
          setHotspotVisible(true);
          setHotspotScreenPos({
            x: sx,
            y: Math.max(isMobile ? 36 : 42, Math.min(sy, isMobile ? h - 34 : h - 42)),
            flipped: shouldFlip
          });
        } else {
          setHotspotVisible(false);
        }
      } else {
        setHotspotVisible(false);
      }

      renderer.render(scene, camera);
    };

    animate();

    // 8. ResizeObserver
    const handleResize = () => {
      if (!containerRef.current || !renderer || !camera) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (w === 0 || h === 0) return;

      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(containerRef.current);

    // Fullscreen change listener
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      setTimeout(handleResize, 100);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      if (pendingTransitionTimerRef.current) {
        clearTimeout(pendingTransitionTimerRef.current);
        pendingTransitionTimerRef.current = null;
      }
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      canvasDom.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();

      // Dispose scene meshes
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [isActivated, goToStep]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (notesModalOpen) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLoading && !isReady) return;
        if (!isActivated) {
          const nextIdx = Math.min(stepIndex + 1, STEPS.length - 1);
          if (nextIdx !== stepIndex) {
            pendingStepRef.current = nextIdx;
          }
          setIsActivated(true);
          return;
        }
        goToStep(Math.min(stepIndex + 1, STEPS.length - 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isLoading && !isReady) return;
        goToStep(Math.max(stepIndex - 1, 0));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stepIndex, notesModalOpen, isActivated, isLoading, isReady, goToStep]);

  // Viewer activation and navigation handlers
  const handleActivatePreview = () => {
    if (isLoading && !isReady) return;
    pendingStepRef.current = null;
    if (!isActivated) {
      setIsActivated(true);
    }
  };

  const handleNavNext = () => {
    if (isLoading && !isReady) return;

    if (!isActivated) {
      pendingStepRef.current = (stepIndex + 1) % STEPS.length;
      setIsActivated(true);
      return;
    }

    goToStep((stepIndex + 1) % STEPS.length);
  };

  const handleNavPrev = () => {
    if (isLoading && !isReady) return;
    goToStep(Math.max(stepIndex - 1, 0));
  };

  const handleStepSelect = (idx) => {
    if (isLoading && !isReady) return;

    if (!isActivated) {
      pendingStepRef.current = idx !== stepIndex ? idx : null;
      setIsActivated(true);
      return;
    }

    goToStep(idx);
  };

  // Step 5 target switch
  const handleSelectTarget = (targetId) => {
    setSelectedTarget(targetId);
    if (targetId === 'T01') {
      setCameraDestination([62, 13, 94], [8, -13, 12]);
      hotspotWorldPosRef.current = new THREE.Vector3(8, -8, 25);
      setHotspotLabel('T01 / EXTENDED SOURCE');
    } else {
      setCameraDestination([39, 0, 31], [30, -7, -14]);
      hotspotWorldPosRef.current = new THREE.Vector3(30, -7, -14);
      setHotspotLabel('T02 / COMPACT SOURCE');
    }
  };

  // Step 3 flight replay toggle (Play / Pause / Resume / Replay)
  const handleToggleFlight = () => {
    if (isFlightReplaying) {
      pauseFlight();
    } else {
      let currentP = flightAnimRef.current.progress;
      if (currentP >= 1) {
        currentP = 0;
        flightAnimRef.current.progress = 0;
        setFlightProgress(0);
        updateFlightPosition(0);
      }
      flightAnimRef.current.lastTime = performance.now();
      flightAnimRef.current.active = true;
      setIsFlightReplaying(true);

      if (currentP === 0) {
        updateFlightPosition(0);
        if (!userInteractedRef.current) {
          setCameraDestination([68, 78, 100], [0, 10, 14]);
        }
      }
    }
  };

  // Timeline slider scrubbing handlers
  const handleSliderChange = (e) => {
    const val = parseFloat(e.target.value);
    const clamped = Math.max(0, Math.min(100, isNaN(val) ? 0 : val));
    const t = clamped / 100;
    setFlightProgress(clamped);
    flightAnimRef.current.progress = t;
    updateFlightPosition(t);
    if (isFlightReplaying) {
      flightAnimRef.current.lastTime = performance.now();
      if (t >= 1) {
        flightAnimRef.current.active = false;
        setIsFlightReplaying(false);
      }
    }
  };

  const handleSliderPointerDown = () => {
    isScrubbingRef.current = true;
    const handleRelease = () => {
      isScrubbingRef.current = false;
      flightAnimRef.current.lastTime = performance.now();
      window.removeEventListener('pointerup', handleRelease);
      window.removeEventListener('touchend', handleRelease);
      window.removeEventListener('mouseup', handleRelease);
    };
    window.addEventListener('pointerup', handleRelease);
    window.addEventListener('touchend', handleRelease);
    window.addEventListener('mouseup', handleRelease);
  };

  // Layer toggle handler
  const handleToggleLayer = (layerKey) => {
    setLayers((prev) => {
      const next = { ...prev, [layerKey]: !prev[layerKey] };
      applyLayerVisibility(next);
      return next;
    });
  };

  // Shell opacity slider handler
  const handleOpacityChange = (e) => {
    const val = parseFloat(e.target.value) / 100;
    setShellOpacity(val);
    applyShellOpacity(val);
  };

  // Restore step layers
  const handleRestoreLayers = () => {
    const step = STEPS[stepIndex];
    setLayers({ ...step.layers });
    applyLayerVisibility(step.layers);
    setShellOpacity(1.0);
    applyShellOpacity(1.0);
  };

  // Reset view button handler
  const handleResetView = () => {
    userInteractedRef.current = false;
    pauseFlight();
    if (stepIndex === 4) {
      handleSelectTarget(selectedTarget);
      return;
    }
    const step = STEPS[stepIndex];
    setCameraDestination(step.pos, step.target);
    if (stepIndex === 2) {
      if (flightAnimRef.current.progress > 0) {
        updateFlightPosition(flightAnimRef.current.progress);
      } else if (step.hotspot) {
        hotspotWorldPosRef.current = new THREE.Vector3(...step.hotspot);
        setHotspotLabel(step.hotspotLabel);
      }
    } else if (step.hotspot) {
      hotspotWorldPosRef.current = new THREE.Vector3(...step.hotspot);
      setHotspotLabel(step.hotspotLabel);
    }
  };

  // Fullscreen toggle
  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (wrapperRef.current?.requestFullscreen) {
          await wrapperRef.current.requestFullscreen();
        }
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen request rejected:', err);
    }
  };

  return (
    <div ref={wrapperRef} className="drone-experience">
      {/* Top Experience Masthead */}
      <div className="drone-masthead">
        <div className="drone-masthead-title">
          <span>{say('FIELD ATLAS /')}</span>
          <b>{say('SUBSURFACE INTELLIGENCE')}</b>
        </div>
        <div className="drone-masthead-actions">
          <button
            type="button"
            className="drone-masthead-btn"
            onClick={() => setNotesModalOpen(true)}
            aria-label="Open model notes"
          >
            {say('Model notes')}
          </button>
          <button
            type="button"
            className="drone-masthead-btn"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
          >
            {say(isFullscreen ? 'Exit full screen ↙' : 'Full screen ↗')}
          </button>
        </div>
      </div>

      {/* Main Responsive Grid Layout */}
      <div className="drone-model-layout">
        {/* Left Column: Story & Narrative Panels */}
        <div className="drone-story drone-info-panel">
          <div className="drone-story-content">
            <div className="drone-story-body">
              <div className="drone-eyebrow">
                {String(stepIndex + 1).padStart(2, '0')} / {c.text(`hardware.chapter.${currentStep.id}_eyebrow`)}
              </div>

              <h3 className="drone-title">
                <Headline value={c.text(`hardware.chapter.${currentStep.id}_title`)} />
              </h3>

              <p className="drone-description">{c.text(`hardware.chapter.${currentStep.id}_description`)}</p>

              <div className="drone-metrics">
                {currentStep.metrics.map((m, idx) => (
                  <div key={idx} className="drone-metric">
                    <strong>{figure(`value_${currentStep.id}_${idx + 1}`)}</strong>
                    <small>{say(m.label)}</small>
                  </div>
                ))}
              </div>

              {/* Dynamic Step Extra Controls */}
              {[2, 4, 5].includes(stepIndex) && (
                <div className="drone-step-extra">
                  {/* Step 3: Flight Replay */}
                  {stepIndex === 2 && (
                    <div className="drone-flight-controls">
                      <div className="drone-flight-actions">
                        <button
                          type="button"
                          className="drone-flight-btn drone-flight-toggle-btn"
                          onClick={handleToggleFlight}
                          disabled={isFallback || isLoading || !isActivated || !isReady}
                          aria-pressed={isFlightReplaying}
                          aria-label={
                            isFlightReplaying
                              ? 'Pause flight replay animation'
                              : flightProgress >= 100
                              ? 'Replay simulated flight animation'
                              : flightProgress > 0
                              ? 'Resume simulated flight animation'
                              : 'Play simulated flight animation'
                          }
                        >
                          {say(isFlightReplaying
                            ? '⏸ Pause Animation'
                            : flightProgress >= 100
                            ? '↺ Replay Flight'
                            : flightProgress > 0
                            ? '▶ Resume Flight'
                            : '▶ Play Simulated Flight')}
                        </button>
                        <button
                          type="button"
                          className="drone-flight-restart-btn"
                          onClick={handleRestartFlight}
                          disabled={
                            isFallback ||
                            isLoading ||
                            !isActivated ||
                            !isReady ||
                            (flightProgress === 0 && !isFlightReplaying)
                          }
                          title={say('Restart flight to beginning')}
                          aria-label={say('Restart flight to beginning')}
                        >
                          {say('↺ Restart')}
                        </button>
                      </div>

                      <div className="drone-flight-timeline-wrap">
                        <div className="drone-flight-slider-container">
                          <input
                            type="range"
                            className="drone-flight-slider"
                            min="0"
                            max="100"
                            step="0.1"
                            value={flightProgress}
                            onChange={handleSliderChange}
                            onInput={handleSliderChange}
                            onPointerDown={handleSliderPointerDown}
                            disabled={isFallback || isLoading || !isActivated || !isReady}
                            aria-label="Flight replay timeline"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            aria-valuenow={Math.round(flightProgress)}
                            aria-valuetext={formatTime((flightProgress / 100) * TOTAL_FLIGHT_DURATION) + ' of ' + formatTime(TOTAL_FLIGHT_DURATION)}
                            style={{
                              background: 'linear-gradient(to right, #bfe4ff ' + flightProgress + '%, #242424 ' + flightProgress + '%)'
                            }}
                          />
                        </div>
                        <div className="drone-flight-time-row">
                          <span className="drone-flight-time-label">{say('REPLAY')}</span>
                          <div className="drone-flight-time-values">
                            <span className="drone-flight-time-curr">
                              {formatTime(
                                (flightProgress / 100) * TOTAL_FLIGHT_DURATION
                              )}
                            </span>
                            <span className="drone-flight-time-sep">/</span>
                            <span className="drone-flight-time-total">
                              {formatTime(TOTAL_FLIGHT_DURATION)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Step 5: Source Options */}
                  {stepIndex === 4 && (
                    <div>
                      <div className="drone-source-options">
                        <button
                          type="button"
                          className={`drone-source-btn ${selectedTarget === 'T01' ? 'active' : ''}`}
                          onClick={() => handleSelectTarget('T01')}
                        >
                          {say('T01 · Extended')}
                        </button>
                        <button
                          type="button"
                          className={`drone-source-btn ${selectedTarget === 'T02' ? 'active' : ''}`}
                          onClick={() => handleSelectTarget('T02')}
                        >
                          {say('T02 · Compact')}
                        </button>
                      </div>
                      <div className="drone-target-note">
                        {say(selectedTarget === 'T01'
                          ? 'ASSUMED VOLUME / 6,744 m³'
                          : 'ASSUMED VOLUME / 544 m³')}
                      </div>
                    </div>
                  )}

                  {/* Step 6: Reading List */}
                  {stepIndex === 5 && (
                    <div className="drone-reading-list">
                      <span>{say('Geological context')}</span>
                      <span>{say('Complementary methods')}</span>
                      <span>{say('Ground validation')}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Story Footer with Rule and Insight Description Text */}
            <div className="drone-story-footer">
              <div className="drone-rule" />
              <p className="drone-insight">{c.text(`hardware.chapter.${currentStep.id}_insight`)}</p>
            </div>
          </div>

          {/* Stationary Horizontally-Aligned Navigation Buttons */}
          <div className="drone-story-nav">
            {/* there is nothing to go back to on the first step */}
            {stepIndex > 0 && (
              <button
                type="button"
                className="drone-nav-circle"
                onClick={handleNavPrev}
                disabled={isLoading && !isReady}
                aria-label="Previous step"
              >
                ←
              </button>
            )}
            <button
              type="button"
              className="drone-nav-next"
              onClick={handleNavNext}
              disabled={isLoading && !isReady}
              aria-label={stepIndex === 0 ? 'Start Journey' : 'Next step'}
            >
              <span>{stepIndex === 0 ? say('Start Journey') : c.text(`hardware.chapter.${currentStep.id}_next`)}</span>
              <span>→</span>
            </button>
          </div>
        </div>

        {/* Right Column: 3D Interactive Canvas */}
        <div
          className={`drone-viewer ${isActivated && isReady ? 'ready' : ''} ${isFallback ? 'fallback-active' : ''} ${!isActivated ? 'drone-preview-mode' : ''}`}
        >
          {/* Fallback image */}
          <img
            className="drone-fallback"
            src={c.text(FALLBACK_BY_STEP[currentStep.id] || FALLBACK_KEYS[currentStep.fallbackImage])}
            alt={c.image(FALLBACK_BY_STEP[currentStep.id] || FALLBACK_KEYS[currentStep.fallbackImage]).alt}
          />

          {/* Interactive 3D Activation Overlay Button */}
          {!isActivated && !isFallback && (
            <button
              type="button"
              className="drone-preview-overlay"
              onClick={handleActivatePreview}
              aria-label="Activate interactive 3D model viewer"
            >
              <span className="drone-preview-label">{say('ACTIVATE 3D VIEWER')}</span>
            </button>
          )}

          {/* 3D Canvas Container */}
          <div ref={containerRef} className="drone-canvas" />

          {/* Viewer Top Toolbar */}
          <div className="drone-viewer-top">
            <div className="drone-status">
              <span className={`drone-status-dot ${isFallback ? 'error' : ''}`} />
              <span>{say(viewStatusText)}</span>
            </div>

            <div className="drone-viewer-top-actions">
              <button
                type="button"
                className="drone-tool-btn"
                onClick={() => setLayersPanelOpen(!layersPanelOpen)}
                aria-expanded={layersPanelOpen}
                disabled={isFallback || !isActivated || !isReady}
              >
                {say('Layers')} <span>≡</span>
              </button>
            </div>
          </div>

          {/* Layers Popover Panel */}
          {layersPanelOpen && !isFallback && (
            <div className="drone-layers-panel">
              <div className="drone-panel-header">
                <span>{say('SCENE LAYERS')}</span>
                <button
                  type="button"
                  className="drone-close-btn"
                  onClick={() => setLayersPanelOpen(false)}
                  aria-label="Close layers"
                >
                  ×
                </button>
              </div>

              <label className="drone-layer-label">
                <span>{say('Terrain & contours')}</span>
                <input
                  type="checkbox"
                  checked={layers.terrain}
                  onChange={() => handleToggleLayer('terrain')}
                />
              </label>

              <label className="drone-layer-label">
                <span>{say('Survey & UAV')}</span>
                <input
                  type="checkbox"
                  checked={layers.survey}
                  onChange={() => handleToggleLayer('survey')}
                />
              </label>

              <label className="drone-layer-label">
                <span>{say('Magnetic response')}</span>
                <input
                  type="checkbox"
                  checked={layers.magnetic}
                  onChange={() => handleToggleLayer('magnetic')}
                />
              </label>

              <label className="drone-layer-label">
                <span>{say('Subsurface targets')}</span>
                <input
                  type="checkbox"
                  checked={layers.targets}
                  onChange={() => handleToggleLayer('targets')}
                />
              </label>

              <label className="drone-layer-label">
                <span>{say('Geological shell')}</span>
                <input
                  type="checkbox"
                  checked={layers.geology}
                  onChange={() => handleToggleLayer('geology')}
                />
              </label>

              <div className="drone-opacity-control">
                <div className="drone-opacity-label">
                  <span>{say('Shell opacity')}</span>
                  <span>{Math.round(shellOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={Math.round(shellOpacity * 100)}
                  onChange={handleOpacityChange}
                  aria-label="Geological shell opacity"
                />
              </div>

              <button
                type="button"
                className="drone-restore-btn"
                onClick={handleRestoreLayers}
              >
                {say('Restore step layers')}
              </button>
            </div>
          )}

          {/* Floating Projected Hotspot */}
          {hotspotVisible && isActivated && !isFallback && (
            <div
              className={`drone-hotspot ${hotspotScreenPos.flipped ? 'drone-hotspot-flipped' : ''}`}
              style={{
                left: `${hotspotScreenPos.x}px`,
                top: `${hotspotScreenPos.y}px`
              }}
            >
              <div className="drone-hotspot-anchor">
                <span className="drone-hotspot-halo" />
                <span className="drone-hotspot-dot" />
              </div>
              <div className="drone-hotspot-line" />
              <div className="drone-hotspot-card">
                <span className="drone-hotspot-text">{say(hotspotLabel)}</span>
              </div>
            </div>
          )}

          {/* Map Anomaly Legend (visible when magnetic layer is on) */}
          {layers.magnetic && isActivated && !isFallback && (
            <div className="drone-map-legend">
              <span className="drone-legend-title">{say('Magnetic Response')}</span>
              <div className="drone-legend-bar" />
              <div className="drone-legend-labels">
                <span>{say('Lower')}</span>
                <span>{say('Higher')}</span>
              </div>
              <div className="drone-legend-ticks">
                <span>{figure('tick_low')}</span>
                <span>{figure('tick_mid')}</span>
                <span>{figure('tick_high')}</span>
              </div>
              <p className="drone-legend-desc">{say('Calculated magnetic field variation')}</p>
            </div>
          )}

          {/* Loading Indicator */}
          {isLoading && isActivated && !isFallback && (
            <div className="drone-loading">
              <span>{say('Preparing the field atlas')}</span>
              <progress max="100" value={loadProgress} />
            </div>
          )}

          {/* Viewer Bottom Status & Navigation */}
          <div className="drone-viewer-bottom">
            <div className="drone-coord-label">
              <span>{say('LOCAL ENU')}</span>
              <b>{say(currentStep.viewLabel)}</b>
            </div>

            <div className="drone-view-tools">
              <button
                type="button"
                className="drone-tool-btn"
                onClick={handleResetView}
                disabled={isFallback || !isActivated || !isReady}
                title={say("Reset to this step's camera")}
              >
                {say('Reset view')}
              </button>
            </div>
          </div>

          {/* Interaction Hint */}
          <div className={`drone-interaction-hint ${!isActivated ? 'preview-mode' : ''}`}>
            {say(isFallback
              ? 'SLIDE NAVIGATION REMAINS AVAILABLE'
              : !isActivated
              ? 'CLICK PREVIEW OR START JOURNEY TO ACTIVATE 3D'
              : !isReady
              ? 'LOADING 3D MODEL...'
              : 'DRAG TO ORBIT · SCROLL / PINCH TO ZOOM')}
          </div>
        </div>
      </div>

      {/* Bottom Timeline Bar */}
      <footer className="drone-timeline">
        <div className="drone-timeline-top">
          <span>{say('FROM MEASUREMENT TO INTERPRETATION')}</span>
          <span className="synthetic">{say('SYNTHETIC DEMONSTRATION')}</span>
        </div>

        <nav className="drone-timeline-steps" aria-label="Presentation steps">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`drone-step-btn ${stepIndex === idx ? 'active' : ''}`}
              onClick={() => handleStepSelect(idx)}
              disabled={isLoading && !isReady}
              aria-label={`Step ${idx + 1}: ${c.text(`hardware.chapter.${s.id}_name`)}`}
            >
              <span>0{idx + 1}</span>
              {c.text(`hardware.chapter.${s.id}_name`)}
            </button>
          ))}
        </nav>

        <div className="drone-timeline-bottom">
          <span>
            {String(stepIndex + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}
          </span>
          <span>{say('3XMAG TECHNOLOGIES INC.')}</span>
        </div>
      </footer>

      {/* Model Notes Modal */}
      {notesModalOpen && (
        <div
          className="drone-modal-backdrop"
          onClick={() => setNotesModalOpen(false)}
        >
          <div
            className="drone-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="drone-modal-header">
              <span className="drone-modal-eyebrow">{say('MODEL NOTES')}</span>
              <button
                type="button"
                className="drone-close-btn"
                onClick={() => setNotesModalOpen(false)}
                aria-label="Close dialog"
              >
                ×
              </button>
            </div>

            <h2 style={{ whiteSpace: 'pre-line' }}>{say('A scientific illustration.\nA transparent set of assumptions.')}</h2>
            <p>{say("This scene demonstrates the logic of UAV magnetometry using a synthetic local site. It contains no measured survey data or confirmed mineral deposit.")}</p>

            <div className="drone-modal-grid">
              <div>
                <h3>{say('The calculation')}</h3>
                <p>{say("911 uniformly magnetized, 2 m cells. Geoana’s analytic rectangular-prism solver sums the secondary field vectors. The displayed anomaly is the exact scalar difference |B₀ + Bₛ| − |B₀|.")}</p>
                <dl>
                  <dt>{say('Background field')}</dt>
                  <dd>{figure('modal_field_value')}</dd>
                  <dt>{say('Inclination / declination')}</dt>
                  <dd>{figure('modal_angle_value')}</dd>
                  <dt>{say('Sensor clearance')}</dt>
                  <dd>{figure('modal_clearance_value')}</dd>
                  <dt>{say('Map sampling')}</dt>
                  <dd>{figure('modal_sampling_value')}</dd>
                </dl>
              </div>

              <div>
                <h3>{say('The representation')}</h3>
                <p>{say("The anomaly is draped near the surface for readability; it was calculated at sensor height. Textured target envelopes illustrate assumed susceptibility contrasts, not mineral identity or exact cell boundaries.")}</p>
                <p>{say("The UAV is schematic. Terrain is fictional. Rock scans and materials are CC0 assets from Poly Haven; brand artwork was supplied by 3XMAG.")}</p>
              </div>
            </div>

            <h3>{say('Limits')}</h3>
            <p>{say("No remanence, self-demagnetization, interactions, noise, instrument drift or survey-error model. This is a forward model, not an inversion. Ground validation and complementary evidence are needed to interpret a field anomaly.")}</p>

            <div className="drone-modal-links">
              <a
                href="/models/SCIENTIFIC_MODEL.md"
                download="SCIENTIFIC_MODEL.md"
                className="drone-modal-link"
              >
                {say('Scientific model notes ↓')}
              </a>
              <a
                href="/models/synthetic_survey.csv"
                download="synthetic_survey.csv"
                className="drone-modal-link"
              >
                {say('Synthetic data CSV ↓')}
              </a>
              <a
                href="/models/ASSET_CREDITS.md"
                download="ASSET_CREDITS.md"
                className="drone-modal-link"
              >
                {say('Asset credits ↓')}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
