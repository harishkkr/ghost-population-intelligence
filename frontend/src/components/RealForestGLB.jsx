import React, { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

function reportStatus(name, ok, extra = {}) {
  if (typeof window !== 'undefined') {
    window.__GPI_GLB_STATUS__ = window.__GPI_GLB_STATUS__ || {};
    window.__GPI_GLB_STATUS__[name] = { ok, ...extra };
  }
}

function NormalizedGLB({
  url,
  targetSpan,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  name,
  onReady,
}) {
  const { scene } = useGLTF(url);

  const { cloned, scale, offset, dimensions } = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    clone.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxXZ = Math.max(size.x, size.z, 0.001);
    const s = targetSpan / maxXZ;
    const off = new THREE.Vector3(-center.x * s, -box.min.y * s, -center.z * s);
    return {
      cloned: clone,
      scale: s,
      offset: off,
      dimensions: {
        width: Number((size.x * s).toFixed(2)),
        height: Number((size.y * s).toFixed(2)),
        depth: Number((size.z * s).toFixed(2)),
      },
    };
  }, [scene, targetSpan]);

  useEffect(() => {
    reportStatus(name, true, { scale: Number(scale.toFixed(4)), dimensions });
    if (onReady) onReady();
  }, [dimensions, name, onReady, scale]);

  return (
    <group position={position} rotation={rotation}>
      <primitive object={cloned} scale={scale} position={[offset.x, offset.y, offset.z]} />
    </group>
  );
}

export default function RealForestGLB({ forestGroupRef, onTerrainReady }) {
  return (
    <group ref={forestGroupRef}>
      {/* Main realistic mountain forest rotated so mountain is in background & clearing is in front */}
      <NormalizedGLB
        url="/assets/models/the_landscape_is_a_forest_in_the_mountains.glb"
        targetSpan={72}
        position={[0, -1.2, 0]}
        rotation={[0, Math.PI, 0]}
        name="the_landscape_is_a_forest_in_the_mountains.glb"
        onReady={onTerrainReady}
      />

      {/* Restrained foreground/side rock accent (3.5m span, not blocking viewport) */}
      <NormalizedGLB
        url="/assets/models/rock_00__8_grey-white_rock_models_-_with_lods.glb"
        targetSpan={3.5}
        position={[-14.5, -0.8, 10.5]}
        rotation={[0, 0.5, 0]}
        name="rock_00__8_grey-white_rock_models_-_with_lods.glb"
      />
    </group>
  );
}

useGLTF.preload('/assets/models/the_landscape_is_a_forest_in_the_mountains.glb');
useGLTF.preload('/assets/models/rock_00__8_grey-white_rock_models_-_with_lods.glb');
