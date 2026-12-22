import React, { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations, useGLTF } from '@react-three/drei';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { getForestFloorY } from './LidarForestPointCloud';

function reportWildlife(name, ok, extra = {}) {
  if (typeof window !== 'undefined') {
    window.__GPI_GLB_STATUS__ = window.__GPI_GLB_STATUS__ || {};
    window.__GPI_GLB_STATUS__[name] = { ok, ...extra };
  }
}

function applyMaterialGrading(mat, grade) {
  if (!mat) return mat;
  const m = mat.clone();
  if (m.color && grade.tint) {
    m.color.multiply(new THREE.Color(grade.tint));
  }
  if (typeof grade.minRoughness === 'number') {
    m.roughness = Math.max(m.roughness ?? 0.8, grade.minRoughness);
  }
  if (typeof grade.metalness === 'number') {
    m.metalness = Math.min(m.metalness ?? 0.05, grade.metalness);
  }
  if (grade.envCyan) {
    m.emissive = new THREE.Color(grade.envCyan);
    m.emissiveIntensity = grade.envCyanIntensity ?? 0.08;
  }
  m.needsUpdate = true;
  return m;
}

function WildlifeActor({
  url,
  name,
  targetHeight,
  baseXZ,
  rotationY = 0,
  preferredAnim,
  patrolRadius = 0,
  patrolSpeed = 0.14,
  colorGrade,
  reducedMotion = false,
}) {
  const groupRef = useRef();
  const { scene, animations } = useGLTF(url);

  // Normalize strictly by actual world-space bounding-box height (size.y)
  // and place exact foot contact (box.min.y) at local y = 0.
  const { cloned, scale, offset, normalizedDims } = useMemo(() => {
    const c = cloneSkinned(scene);
    c.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (colorGrade && obj.material) {
          obj.material = Array.isArray(obj.material)
            ? obj.material.map((m) => applyMaterialGrading(m, colorGrade))
            : applyMaterialGrading(obj.material, colorGrade);
        }
        if (obj.isSkinnedMesh && obj.skeleton) {
          obj.skeleton.update();
        }
      }
    });
    c.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(c);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const height = Math.max(size.y, 0.001);
    const s = targetHeight / height;
    const off = new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s);

    return {
      cloned: c,
      scale: s,
      offset: off,
      normalizedDims: {
        width: Number((size.x * s).toFixed(2)),
        height: Number((size.y * s).toFixed(2)),
        depth: Number((size.z * s).toFixed(2)),
      },
    };
  }, [colorGrade, scene, targetHeight]);

  const { actions } = useAnimations(animations, groupRef);

  useEffect(() => {
    const animNames = Object.keys(actions || {});
    reportWildlife(name, true, {
      scale: Number(scale.toFixed(5)),
      normalizedDims,
      animations: animNames,
      positionXZ: baseXZ,
    });

    if (animNames.length > 0 && !reducedMotion) {
      const chosen =
        (preferredAnim && actions[preferredAnim]) || actions[animNames[0]];
      chosen?.reset().fadeIn(0.4).play();
    }
    return () => {
      Object.values(actions || {}).forEach((a) => a?.stop());
    };
  }, [actions, baseXZ, name, normalizedDims, preferredAnim, reducedMotion, scale]);

  const baseY = useMemo(() => getForestFloorY(baseXZ[0], baseXZ[1]), [baseXZ]);

  useFrame((state) => {
    if (!groupRef.current || patrolRadius <= 0 || reducedMotion) return;
    const t = state.clock.elapsedTime * patrolSpeed;
    const x = baseXZ[0] + Math.cos(t) * patrolRadius;
    const z = baseXZ[1] + Math.sin(t) * patrolRadius;
    const y = getForestFloorY(x, z);
    groupRef.current.position.set(x, y, z);
    // Face tangent direction of circular walk
    groupRef.current.rotation.y = rotationY - t;
  });

  return (
    <group
      ref={groupRef}
      position={[baseXZ[0], baseY, baseXZ[1]]}
      rotation={[0, rotationY, 0]}
    >
      <primitive object={cloned} scale={scale} position={[offset.x, offset.y, offset.z]} />
    </group>
  );
}

export default function RealWildlifeGLB({ reducedMotion }) {
  // Distributed across natural clearings at varied depths;
  // animals without walk clips in their GLBs remain in a natural idle/grazing pose.
  const actors = [
    {
      url: '/assets/models/deer_non-commercial.glb',
      name: 'deer_non-commercial.glb',
      targetHeight: 1.35,
      baseXZ: [-0.8, 7.5],
      rotationY: 0.45,
      preferredAnim: 'AnimalArmature|AnimalArmature|Eating',
      patrolRadius: 0,
      colorGrade: { tint: '#ccc3b8', minRoughness: 0.76, metalness: 0.04, envCyan: '#0f2c3a', envCyanIntensity: 0.10 },
    },
    {
      url: '/assets/models/tiger.glb',
      name: 'tiger.glb',
      targetHeight: 1.05,
      baseXZ: [3.6, 1.5],
      rotationY: -0.6,
      preferredAnim: 'Walk',
      patrolRadius: 1.4,
      patrolSpeed: 0.16,
      colorGrade: { tint: '#d6cdc2', minRoughness: 0.74, metalness: 0.04, envCyan: '#0f2c3a', envCyanIntensity: 0.09 },
    },
    {
      url: '/assets/models/bear.glb',
      name: 'bear.glb',
      targetHeight: 1.45,
      baseXZ: [-5.5, -3.5],
      rotationY: 0.75,
      patrolRadius: 0, // bear.glb has no animation clips
      colorGrade: { tint: '#c4bab0', minRoughness: 0.78, metalness: 0.03, envCyan: '#11303f', envCyanIntensity: 0.12 },
    },
    {
      url: '/assets/models/rhino_rebuilt.glb',
      name: 'rhino_rebuilt.glb',
      targetHeight: 1.65,
      baseXZ: [4.2, -8.2],
      rotationY: -0.4,
      preferredAnim: 'walking',
      patrolRadius: 1.5,
      patrolSpeed: 0.12,
      // Visible grey skin details without overexposing
      colorGrade: { tint: '#dce2e8', minRoughness: 0.72, metalness: 0.05, envCyan: '#173847', envCyanIntensity: 0.16 },
    },
    {
      url: '/assets/models/elephant.glb',
      name: 'elephant.glb',
      targetHeight: 3.1,
      baseXZ: [-2.2, -13.2],
      rotationY: 0.3,
      patrolRadius: 0, // elephant.glb has no animation clips
      // Natural grey elephant skin with visible texture & subtle cyan reflection
      colorGrade: { tint: '#8a9096', minRoughness: 0.78, metalness: 0.04, envCyan: '#0f2c3a', envCyanIntensity: 0.10 },
    },
  ];

  return (
    <group>
      {actors.map((actor) => (
        <Suspense key={actor.name} fallback={null}>
          <WildlifeActor {...actor} reducedMotion={reducedMotion} />
        </Suspense>
      ))}
    </group>
  );
}

useGLTF.preload('/assets/models/deer_non-commercial.glb');
useGLTF.preload('/assets/models/tiger.glb');
useGLTF.preload('/assets/models/bear.glb');
useGLTF.preload('/assets/models/elephant.glb');
useGLTF.preload('/assets/models/rhino_rebuilt.glb');
