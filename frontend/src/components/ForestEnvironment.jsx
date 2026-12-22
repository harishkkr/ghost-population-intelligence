import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function terrainHeight(x, z) {
  const streamDist = Math.abs(z - Math.sin(x * 0.14) * 3.5);
  const valleyDip = Math.max(0, 1 - streamDist / 4.2) * -0.75;
  const hills =
    Math.sin(x * 0.18) * Math.cos(z * 0.2) * 0.55 +
    Math.sin(x * 0.08 + z * 0.1) * 0.35;
  return hills + valleyDip;
}

export function getGroundY(x, z) {
  return terrainHeight(x, z);
}

export default function ForestEnvironment() {
  const trunkRef = useRef();
  const crownLowRef = useRef();
  const crownTopRef = useRef();
  const grassRef = useRef();
  const streamMatRef = useRef();

  const groundGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(58, 44, 64, 48);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, terrainHeight(x, z));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const streamGeo = useMemo(() => {
    const pts = [];
    for (let i = -28; i <= 28; i += 2) {
      const z = Math.sin(i * 0.14) * 3.5;
      pts.push(new THREE.Vector3(i, terrainHeight(i, z) + 0.14, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 64, 1.05, 6, false);
  }, []);

  const trees = useMemo(() => {
    const list = [];
    for (let i = 0; i < 210; i++) {
      const s1 = ((i * 9301 + 49297) % 233280) / 233280;
      const s2 = ((i * 7919 + 104729) % 233280) / 233280;
      const s3 = ((i * 3571 + 19937) % 233280) / 233280;
      const x = (s1 - 0.5) * 48;
      const z = (s2 - 0.5) * 34;
      // Keep clear of stream bed
      const streamDist = Math.abs(z - Math.sin(x * 0.14) * 3.5);
      if (streamDist < 2.2) continue;
      // Keep clear of central sensor corridors so posts stay readable
      if (Math.abs(x) < 15.5 && (Math.abs(z + 9) < 3.4 || Math.abs(z) < 3.4 || Math.abs(z - 9) < 3.4)) {
        if (s3 < 0.65) continue;
      }
      const y = terrainHeight(x, z);
      const scale = 0.75 + s3 * 0.85;
      list.push({ x, y, z, scale });
    }
    return list;
  }, []);

  const grassTufts = useMemo(() => {
    const list = [];
    for (let i = 0; i < 520; i++) {
      const s1 = ((i * 4219 + 17389) % 233280) / 233280;
      const s2 = ((i * 6133 + 31991) % 233280) / 233280;
      const s3 = ((i * 2741 + 11213) % 233280) / 233280;
      const x = (s1 - 0.5) * 44;
      const z = (s2 - 0.5) * 32;
      const streamDist = Math.abs(z - Math.sin(x * 0.14) * 3.5);
      if (streamDist < 1.35) continue;
      list.push({
        x,
        y: terrainHeight(x, z),
        z,
        scale: 0.6 + s3 * 0.8,
        rotY: s3 * Math.PI,
      });
    }
    return list;
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    trees.forEach((t, i) => {
      dummy.position.set(t.x, t.y + 0.6 * t.scale, t.z);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 1.55 * t.scale, t.z);
      dummy.updateMatrix();
      crownLowRef.current?.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 2.45 * t.scale, t.z);
      dummy.updateMatrix();
      crownTopRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (crownLowRef.current) crownLowRef.current.instanceMatrix.needsUpdate = true;
    if (crownTopRef.current) crownTopRef.current.instanceMatrix.needsUpdate = true;

    grassTufts.forEach((g, i) => {
      dummy.position.set(g.x, g.y + 0.18 * g.scale, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.set(g.scale, g.scale, g.scale);
      dummy.updateMatrix();
      grassRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (grassRef.current) grassRef.current.instanceMatrix.needsUpdate = true;
  }, [trees, grassTufts]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (streamMatRef.current) {
      streamMatRef.current.emissiveIntensity = 0.25 + Math.sin(t * 1.6) * 0.08;
    }
  });

  return (
    <group>
      {/* Low-poly forest floor */}
      <mesh geometry={groundGeo} receiveShadow>
        <meshStandardMaterial color="#0b1a16" roughness={0.95} flatShading />
      </mesh>

      {/* Winding night stream */}
      <mesh geometry={streamGeo} scale={[1, 0.22, 1]}>
        <meshStandardMaterial
          ref={streamMatRef}
          color="#174a5c"
          emissive="#1e6f8c"
          emissiveIntensity={0.28}
          roughness={0.2}
          metalness={0.5}
          transparent
          opacity={0.86}
        />
      </mesh>

      {/* Instanced low-poly tree trunks */}
      <instancedMesh ref={trunkRef} args={[null, null, trees.length]}>
        <cylinderGeometry args={[0.1, 0.15, 1.2, 5]} />
        <meshStandardMaterial color="#2a1f18" roughness={0.95} flatShading />
      </instancedMesh>

      {/* Instanced lower pine cones */}
      <instancedMesh ref={crownLowRef} args={[null, null, trees.length]}>
        <coneGeometry args={[0.85, 1.6, 6]} />
        <meshStandardMaterial color="#102b22" roughness={0.9} flatShading />
      </instancedMesh>

      {/* Instanced upper pine cones */}
      <instancedMesh ref={crownTopRef} args={[null, null, trees.length]}>
        <coneGeometry args={[0.62, 1.4, 6]} />
        <meshStandardMaterial color="#15382c" roughness={0.88} flatShading />
      </instancedMesh>

      {/* Instanced grass tufts */}
      <instancedMesh ref={grassRef} args={[null, null, grassTufts.length]}>
        <coneGeometry args={[0.09, 0.36, 4]} />
        <meshStandardMaterial color="#1b4332" roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  );
}
