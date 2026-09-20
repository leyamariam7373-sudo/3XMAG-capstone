import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import "./Showcase.css";

/*
  Each object represents one controlled product view.

  position:
  Where the camera moves.

  target:
  Which part of the model the camera looks toward.

  title and description:
  Text shown beside the model.
*/
const modelViews = [
  {
    title: "Aircraft Overview",
    description:
      "A complete three-quarter view showing the aircraft's overall shape.",
    position: [9, 4.5, 10.5],
    target: [0, -0.04, -0.66],
  },
  {
    title: "Side Profile",
    description:
      "A locked side view showing the full length and profile of the aircraft.",
    position: [16, 2.5, -0.66],
    target: [0, -0.04, -0.66],
  },
  {
    title: "Top Overview",
    description:
      "An elevated view showing the wingspan and upper structure.",
    position: [0, 18, -0.5],
    target: [0, -0.04, -0.66],
  },
  {
    title: "Front Detail",
    description:
      "A closer view focused toward the forward section of the aircraft.",
    position: [5.5, 2.2, 10],
    target: [0, 0, 1.8],
  },
  {
    title: "Missile Launcher",
    description: "Close-up of the multi-launch missile pod.",

    position: [3.2, -0.42, 3.15],
    target: [2.7, -0.45, 1.75],
  },
  {
    title: "Rear Detail",
    description:
      "A closer view of the rear section and aircraft body.",
    position: [-4.5, 2.5, -11],
    target: [0, 0, -3],
  },
  {
    title: "Air Vents",
    description:
      "Cooling ventilation for the aircraft body.",

    position: [-6.2, 0.9, 2.6],
    target: [-4.2, 0.35, 1.15],
  },
];

function Model() {
  const { scene } = useGLTF("/models/AirCraft.glb");

  useEffect(() => {
    scene.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
  }, [scene]);

  return <primitive object={scene} position={[0, 0, 0]} />;
}



/*
  This component controls the camera.

  targetPosition:
  The camera position selected by the arrows.

  targetLookAt:
  The point on the model the camera must face.
*/
function CameraController({ view }) {
  const { camera } = useThree();
  const controlsRef = useRef();

  const destinationPosition = useRef(
    new THREE.Vector3(...view.position)
  );

  const destinationTarget = useRef(
    new THREE.Vector3(...view.target)
  );

  useEffect(() => {
    destinationPosition.current.set(...view.position);
    destinationTarget.current.set(...view.target);
  }, [view]);

  useFrame((_, delta) => {
    if (!controlsRef.current) {
      return;
    }

    /*
      damp() creates smooth motion.

      A higher number moves faster.
      A lower number moves more slowly.
    */
    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      destinationPosition.current.x,
      4,
      delta
    );

    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      destinationPosition.current.y,
      4,
      delta
    );

    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      destinationPosition.current.z,
      4,
      delta
    );

    controlsRef.current.target.x = THREE.MathUtils.damp(
      controlsRef.current.target.x,
      destinationTarget.current.x,
      4,
      delta
    );

    controlsRef.current.target.y = THREE.MathUtils.damp(
      controlsRef.current.target.y,
      destinationTarget.current.y,
      4,
      delta
    );

    controlsRef.current.target.z = THREE.MathUtils.damp(
      controlsRef.current.target.z,
      destinationTarget.current.z,
      4,
      delta
    );

    controlsRef.current.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableRotate={false}
      enablePan={false}
      enableZoom={false}
      target={view.target}
    />
  );
}

function Ground() {
  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, -1.7, 0]}
      receiveShadow
    >
      <planeGeometry args={[40, 40]} />

      <shadowMaterial
        transparent
        opacity={0.25}
      />
    </mesh>
  );
}

function StudioLighting() {
  const keyLightRef = useRef();
  const fillLightRef = useRef();
  const topLightRef = useRef();
  const underLightRef = useRef();
  const rearLightRef = useRef();

  useEffect(() => {
    RectAreaLightUniformsLib.init();

    keyLightRef.current?.lookAt(0, 0, 0);
    fillLightRef.current?.lookAt(0, 0, 0);
    topLightRef.current?.lookAt(0, 0, 0);
    underLightRef.current?.lookAt(0, 0, 0);
    rearLightRef.current?.lookAt(0, 0, 0);
  }, []);

  return (
    <>
      <ambientLight intensity={0.08} />

      {/* Main front light — reduced */}
      <rectAreaLight
        ref={keyLightRef}
        position={[7, 5, 8]}
        width={9}
        height={9}
        intensity={7}
        color="#ffffff"
      />

      {/* Opposite-side fill — increased */}
      <rectAreaLight
        ref={fillLightRef}
        position={[-7, 4, 5]}
        width={9}
        height={8}
        intensity={6}
        color="#e8efff"
      />

      {/* Top light */}
      <rectAreaLight
        ref={topLightRef}
        position={[0, 8, 0]}
        width={11}
        height={8}
        intensity={5}
        color="#ffffff"
      />

      {/* Rear light — reveals the back */}
      <rectAreaLight
        ref={rearLightRef}
        position={[0, 4, -9]}
        width={8}
        height={7}
        intensity={5}
        color="#dce8ff"
      />

      {/* Under fill */}
      <rectAreaLight
        ref={underLightRef}
        position={[0, -4, 1]}
        width={7}
        height={6}
        intensity={2}
        color="#c8d4ff"
      />
    </>
  );
}

function Scene({ view }) {
  return (
    <>
      <StudioLighting />
      <Model />
      <Ground />
      <CameraController view={view} />
    </>
  );
}

function Showcase() {
  const [currentViewIndex, setCurrentViewIndex] = useState(0);

  const currentView = modelViews[currentViewIndex];

  function showPreviousView() {
    setCurrentViewIndex((currentIndex) => {
      if (currentIndex === 0) {
        return modelViews.length - 1;
      }

      return currentIndex - 1;
    });
  }

  function showNextView() {
    setCurrentViewIndex((currentIndex) => {
      if (currentIndex === modelViews.length - 1) {
        return 0;
      }

      return currentIndex + 1;
    });
  }

  return (
    <main className="page">
      <section className="drone-viewer">
        <div className="model-area">
          <Canvas
            shadows
            camera={{
              position: modelViews[0].position,
              fov: 40,
              near: 0.1,
              far: 200,
            }}
          >
            <color attach="background" args={["#000000"]} />

            <Scene view={currentView} />
          </Canvas>

          <button
            type="button"
            className="camera-arrow camera-arrow-left"
            onClick={showPreviousView}
            aria-label="Show previous model view"
          >
            ←
          </button>

          <button
            type="button"
            className="camera-arrow camera-arrow-right"
            onClick={showNextView}
            aria-label="Show next model view"
          >
            →
          </button>

          <div className="view-progress">
            {modelViews.map((view, index) => (
              <button
                key={view.title}
                type="button"
                className={
                  index === currentViewIndex
                    ? "progress-dot progress-dot-active"
                    : "progress-dot"
                }
                onClick={() => setCurrentViewIndex(index)}
                aria-label={`Show ${view.title}`}
              />
            ))}
          </div>
        </div>

        <aside className="feature-information">
          <p className="feature-label">
            MODEL VIEW {currentViewIndex + 1}
          </p>

          <h1>{currentView.title}</h1>

          <p>{currentView.description}</p>

          <p className="view-number">
            {String(currentViewIndex + 1).padStart(2, "0")}
            <span>/</span>
            {String(modelViews.length).padStart(2, "0")}
          </p>
        </aside>
      </section>
    </main>
  );
}

export default Showcase;