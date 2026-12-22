import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Wildlife observation paths (matching locked Stage 2 positions, never modifying them)
const WILDLIFE_TARGETS = [
  { id: 'CAM-DEER', targetXZ: [-0.8, 7.5], mountHeight: 1.2 },
  { id: 'CAM-TIGER', targetXZ: [3.6, 1.5], mountHeight: 1.25 },
  { id: 'CAM-BEAR', targetXZ: [-5.5, -3.5], mountHeight: 1.3 },
  { id: 'CAM-RHINO', targetXZ: [4.2, -8.2], mountHeight: 1.3 },
  { id: 'CAM-ELEPHANT', targetXZ: [-2.2, -13.2], mountHeight: 1.4 },
];

function TrailCameraOnTrunk({ mount, reducedMotion }) {
  const pulseRef = useRef();

  useFrame((state) => {
    if (!pulseRef.current || reducedMotion) return;
    // Occasional restrained scan pulse every ~4 seconds
    const cycle = (state.clock.elapsedTime * 0.25 + mount.phase) % 1;
    if (cycle < 0.45) {
      const p = cycle / 0.45;
      const s = 0.5 + p * 1.4;
      pulseRef.current.visible = true;
      pulseRef.current.scale.set(s, s, s);
      pulseRef.current.material.opacity = (1 - p) * 0.28;
    } else {
      pulseRef.current.visible = false;
    }
  });

  const { trunkCenter, trunkR, yaw } = mount;

  return (
    <group position={trunkCenter}>
      {/* Nylon mounting strap hugging the actual tree trunk */}
      <mesh>
        <cylinderGeometry args={[trunkR + 0.01, trunkR + 0.01, 0.045, 14]} />
        <meshStandardMaterial color="#1a1d1a" roughness={0.9} />
      </mesh>

      {/* Camera-trap unit mounted flush on trunk surface, facing wildlife path */}
      <group rotation={[0, yaw, 0]}>
        <group position={[0, 0, trunkR + 0.055]}>
          {/* Mounting bracket */}
          <mesh position={[0, 0, -0.042]}>
            <boxGeometry args={[0.08, 0.14, 0.02]} />
            <meshStandardMaterial color="#232824" roughness={0.8} metalness={0.3} />
          </mesh>

          {/* Compact weatherproof olive-green trail-camera housing */}
          <mesh castShadow>
            <boxGeometry args={[0.16, 0.22, 0.09]} />
            <meshStandardMaterial color="#2b3a29" roughness={0.78} metalness={0.12} />
          </mesh>

          {/* Recessed optical camera lens */}
          <mesh position={[0, 0.015, 0.048]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.028, 0.032, 0.024, 14]} />
            <meshStandardMaterial color="#0d1114" metalness={0.85} roughness={0.15} />
          </mesh>
          <mesh position={[0, 0.015, 0.061]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.006, 12]} />
            <meshBasicMaterial color="#1e3a4c" />
          </mesh>

          {/* Infrared LED array (top bezel) */}
          {[-0.035, 0, 0.035].map((lx, i) => (
            <React.Fragment key={i}>
              <mesh position={[lx, 0.072, 0.047]}>
                <sphereGeometry args={[0.008, 6, 6]} />
                <meshBasicMaterial color="#4a1515" />
              </mesh>
              <mesh position={[lx, 0.055, 0.047]}>
                <sphereGeometry args={[0.008, 6, 6]} />
                <meshBasicMaterial color="#4a1515" />
              </mesh>
            </React.Fragment>
          ))}

          {/* PIR motion sensor window (lower bezel) */}
          <mesh position={[0, -0.058, 0.047]}>
            <boxGeometry args={[0.065, 0.032, 0.012]} />
            <meshStandardMaterial color="#7b8783" roughness={0.35} transparent opacity={0.85} />
          </mesh>

          {/* Subtle status LED indicator */}
          <mesh position={[0.055, 0.082, 0.047]}>
            <sphereGeometry args={[0.008, 8, 8]} />
            <meshBasicMaterial color="#34d399" />
          </mesh>

          {/* Restrained detection field-of-view cone toward animal path */}
          <mesh position={[0, -0.04, 1.35]} rotation={[Math.PI / 2 + 0.04, 0, 0]}>
            <coneGeometry args={[0.55, 2.6, 16, 1, true]} />
            <meshBasicMaterial
              color="#38bdf8"
              transparent
              opacity={0.055}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Occasional subtle scan pulse ring */}
          <mesh ref={pulseRef} position={[0, 0.015, 0.35]}>
            <ringGeometry args={[0.14, 0.165, 20]} />
            <meshBasicMaterial
              color="#22d3ee"
              transparent
              opacity={0.2}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function CameraTrapUnits({ treeAnchors, reducedMotion }) {
  const mounts = useMemo(() => {
    if (!treeAnchors || treeAnchors.length === 0) return [];
    const usedKeys = new Set();
    const result = [];

    WILDLIFE_TARGETS.forEach((wt, idx) => {
      let bestTree = null;
      let bestDist = Infinity;

      for (const tree of treeAnchors) {
        if (usedKeys.has(tree.key)) continue;
        const d = Math.hypot(tree.pos[0] - wt.targetXZ[0], tree.pos[2] - wt.targetXZ[1]);
        // Pick a nearby trunk (2.2m to 10.5m) with enough height
        if (d >= 2.2 && d <= 10.5 && tree.trunkH >= 2.2 && d < bestDist) {
          bestDist = d;
          bestTree = tree;
        }
      }

      if (!bestTree) return;
      usedKeys.add(bestTree.key);

      const hFrac = Math.min(1, wt.mountHeight / Math.max(bestTree.trunkH, 0.1));
      // Exact trunk radius matching buildTreeArchetype: CylinderGeometry(0.06, 0.22, trunkH)
      const trunkR = (0.22 - (0.22 - 0.06) * hFrac) * bestTree.scale;

      const dx = wt.targetXZ[0] - bestTree.pos[0];
      const dz = wt.targetXZ[1] - bestTree.pos[2];
      const yaw = Math.atan2(dx, dz);

      result.push({
        id: wt.id,
        trunkCenter: [bestTree.pos[0], bestTree.pos[1] + wt.mountHeight, bestTree.pos[2]],
        trunkR,
        yaw,
        phase: idx * 0.22,
      });
    });

    return result;
  }, [treeAnchors]);

  return (
    <group>
      {mounts.map((m) => (
        <TrailCameraOnTrunk key={m.id} mount={m} reducedMotion={reducedMotion} />
      ))}
    </group>
  );
}
