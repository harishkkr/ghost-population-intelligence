import React, { Component, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import LidarForestPointCloud from './LidarForestPointCloud';
import RealWildlifeGLB from './RealWildlifeGLB';
import CameraTrapUnits from './CameraTrapUnits';

class GLBErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error) {
    if (typeof window !== 'undefined') {
      window.__GPI_GLB_ERRORS__ = window.__GPI_GLB_ERRORS__ || [];
      window.__GPI_GLB_ERRORS__.push(String(error));
    }
    console.error('Wildlife GLB error:', error);
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function LidarCameraRig({ scrollProgressRef, reducedMotion }) {
  const { camera } = useThree();

  // Locked Stage 1.8 camera composition
  const cameraCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.5, 4.2, 19.5),
        new THREE.Vector3(1.5, 3.8, 11.5),
        new THREE.Vector3(-4.5, 3.6, 3.5),
        new THREE.Vector3(2.5, 4.2, -4.5),
        new THREE.Vector3(-2.0, 5.2, -12.0),
        new THREE.Vector3(1.0, 6.8, -18.5),
      ]),
    []
  );

  const lookAtCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.5, 2.2, -4.0),
        new THREE.Vector3(-1.0, 2.2, -8.0),
        new THREE.Vector3(1.5, 2.2, -12.0),
        new THREE.Vector3(-0.5, 2.1, -18.0),
        new THREE.Vector3(0.0, 2.0, -24.0),
        new THREE.Vector3(0.0, 1.8, -30.0),
      ]),
    []
  );

  const smoothScroll = useRef(0);
  const currentLookAt = useRef(new THREE.Vector3(-2.5, 2.2, -4.0));

  useFrame((state, delta) => {
    const targetScroll = THREE.MathUtils.clamp(scrollProgressRef.current ?? 0, 0, 1);
    smoothScroll.current = THREE.MathUtils.lerp(
      smoothScroll.current,
      targetScroll,
      reducedMotion ? 1.0 : delta * 3.0
    );

    const pos = cameraCurve.getPointAt(smoothScroll.current);
    const look = lookAtCurve.getPointAt(smoothScroll.current);

    if (!reducedMotion) {
      pos.x += state.pointer.x * 0.85;
      pos.y += state.pointer.y * 0.4;
    }

    camera.position.lerp(pos, reducedMotion ? 1.0 : delta * 3.5);
    currentLookAt.current.lerp(look, reducedMotion ? 1.0 : delta * 3.5);
    camera.lookAt(currentLookAt.current);
  });

  return null;
}

export default function EcologicalScene({ scrollProgressRef, reducedMotion }) {
  const [treeAnchors, setTreeAnchors] = useState([]);

  return (
    <Canvas
      shadows
      gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.24 }}
      camera={{ position: [5.5, 4.2, 19.5], fov: 48 }}
      dpr={[1, 1.75]}
    >
      {/* Deep navy / dark blue nighttime sky & atmospheric depth */}
      <color attach="background" args={['#06101c']} />
      <fogExp2 attach="fog" args={['#06101c', 0.017]} />

      {/* Cool-blue night ambient + sky/forest-floor hemisphere bounce */}
      <ambientLight intensity={0.68} color="#6b9bc0" />
      <hemisphereLight args={['#5b94bd', '#162d20', 0.95]} />

      {/* Gentle moonlight directional light with full woodland shadow frustum */}
      <directionalLight
        castShadow
        position={[16, 24, 14]}
        intensity={1.35}
        color="#cce6fa"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-camera-near={2}
        shadow-camera-far={65}
        shadow-bias={-0.0005}
      />

      {/* Subtle cyan/teal rim lighting across foreground, midground & background clearings */}
      <pointLight position={[0, 4.5, 4]} intensity={0.75} distance={26} color="#38bdf8" />
      <pointLight position={[4, 4.5, -8]} intensity={0.8} distance={24} color="#2dd4bf" />
      <pointLight position={[-4, 5.0, -14]} intensity={0.7} distance={24} color="#38bdf8" />

      <LidarCameraRig scrollProgressRef={scrollProgressRef} reducedMotion={reducedMotion} />
      <LidarForestPointCloud
        scrollProgressRef={scrollProgressRef}
        reducedMotion={reducedMotion}
        onTreeAnchorsReady={setTreeAnchors}
      />

      <GLBErrorBoundary>
        <RealWildlifeGLB reducedMotion={reducedMotion} />
      </GLBErrorBoundary>

      <CameraTrapUnits treeAnchors={treeAnchors} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
