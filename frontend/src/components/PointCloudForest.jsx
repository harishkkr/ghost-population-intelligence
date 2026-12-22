import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getGroundY } from './ForestEnvironment';

const TERRAIN_POINTS = 9500;
const TREE_POINTS = 5500;
const TOTAL_POINTS = TERRAIN_POINTS + TREE_POINTS;

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uMouse;
  attribute float aKind;   // 0 = terrain, 1 = stream, 2 = tree
  attribute float aSeed;
  attribute float aSize;
  varying float vKind;
  varying float vSeed;
  varying float vScroll;
  varying float vY;

  void main() {
    vKind = aKind;
    vSeed = aSeed;
    vScroll = uScroll;

    vec3 pos = position;
    // Subtle stream flow & canopy wind
    if (aKind > 0.5 && aKind < 1.5) {
      pos.x = mod(pos.x + 29.0 + uTime * 0.9, 58.0) - 29.0;
      pos.z = sin(pos.x * 0.14) * 3.5 + (aSeed - 0.5) * 1.7;
    } else if (aKind > 1.5) {
      pos.x += sin(uTime * 0.9 + aSeed * 12.0) * 0.06;
    }

    // Mouse parallax ripple
    pos.y += sin(pos.x * 0.25 + uTime * 0.8) * 0.04;
    pos.x += uMouse.x * 0.35;
    pos.y += uMouse.y * 0.2;

    vY = pos.y;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * (135.0 / max(-mvPosition.z, 1.0));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying float vKind;
  varying float vSeed;
  varying float vScroll;
  varying float vY;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.05, d);

    // Mode palette shifts with scroll just like Pheratech:
    // 0.00 - 0.32: Cool Cyan/Blue LiDAR forest
    // 0.32 - 0.58: Warm Amber/Orange Thermal reveal
    // 0.58 - 0.85: Monochrome Silver/White LiDAR terrain
    // 0.85 - 1.00: Deep Midnight Blue/Emerald Audit mode
    vec3 lidarCyan   = vec3(0.22, 0.78, 0.98);
    vec3 lidarDeep   = vec3(0.08, 0.34, 0.65);
    vec3 thermalHot  = vec3(1.00, 0.58, 0.14);
    vec3 thermalDim  = vec3(0.55, 0.20, 0.06);
    vec3 silverHi    = vec3(0.84, 0.90, 0.95);
    vec3 silverLo    = vec3(0.25, 0.31, 0.36);
    vec3 auditGreen  = vec3(0.30, 0.95, 0.70);

    float tThermal = smoothstep(0.22, 0.38, vScroll) * (1.0 - smoothstep(0.50, 0.64, vScroll));
    float tSilver  = smoothstep(0.50, 0.64, vScroll) * (1.0 - smoothstep(0.78, 0.90, vScroll));
    float tAudit   = smoothstep(0.78, 0.90, vScroll);

    vec3 baseCol = mix(lidarDeep, lidarCyan, clamp(vY * 0.45 + 0.45, 0.0, 1.0));
    if (vKind > 0.5 && vKind < 1.5) {
      baseCol = mix(lidarCyan, vec3(0.55, 0.95, 1.0), 0.6); // glowing stream
    } else if (vKind > 1.5) {
      baseCol = mix(lidarDeep, lidarCyan, 0.35 + vSeed * 0.55); // trees
    }

    vec3 thermCol = mix(thermalDim, thermalHot, clamp(vY * 0.4 + vSeed * 0.6, 0.0, 1.0));
    vec3 silvCol  = mix(silverLo, silverHi, clamp(vY * 0.45 + vSeed * 0.4, 0.0, 1.0));
    vec3 audCol   = mix(lidarDeep, auditGreen, 0.35 + vSeed * 0.35);

    vec3 col = baseCol;
    col = mix(col, thermCol, tThermal);
    col = mix(col, silvCol, tSilver);
    col = mix(col, audCol, tAudit * 0.55);

    float twinkle = 0.72 + 0.28 * sin(uTime * 1.4 + vSeed * 24.0);
    float finalAlpha = alpha * twinkle * (vKind > 1.5 ? 0.68 : 0.78);
    gl_FragColor = vec4(col, finalAlpha);
  }
`;

export default function PointCloudForest({ scrollProgressRef, reducedMotion }) {
  const matRef = useRef();

  const { geometry, uniforms } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(TOTAL_POINTS * 3);
    const kinds = new Float32Array(TOTAL_POINTS);
    const seeds = new Float32Array(TOTAL_POINTS);
    const sizes = new Float32Array(TOTAL_POINTS);

    // 1. Terrain + stream points
    for (let i = 0; i < TERRAIN_POINTS; i++) {
      const i3 = i * 3;
      const s1 = ((i * 9301 + 49297) % 233280) / 233280;
      const s2 = ((i * 7919 + 104729) % 233280) / 233280;
      const s3 = ((i * 3571 + 19937) % 233280) / 233280;

      const x = (s1 - 0.5) * 56;
      const z = (s2 - 0.5) * 42;
      const streamCenter = Math.sin(x * 0.14) * 3.5;
      const isStream = Math.abs(z - streamCenter) < 1.15;

      positions[i3] = x;
      positions[i3 + 1] = getGroundY(x, z) + (isStream ? 0.12 : 0.03);
      positions[i3 + 2] = z;
      kinds[i] = isStream ? 1.0 : 0.0;
      seeds[i] = s3;
      sizes[i] = isStream ? 1.85 : 1.15 + s3 * 0.7;
    }

    // 2. Point-cloud pine trees
    const treeCount = 140;
    const ptsPerTree = Math.floor(TREE_POINTS / treeCount);
    let idx = TERRAIN_POINTS;
    for (let t = 0; t < treeCount; t++) {
      const s1 = ((t * 4219 + 17389) % 233280) / 233280;
      const s2 = ((t * 6133 + 31991) % 233280) / 233280;
      const s3 = ((t * 2741 + 11213) % 233280) / 233280;
      const tx = (s1 - 0.5) * 46;
      const tz = (s2 - 0.5) * 34;
      if (Math.abs(tz - Math.sin(tx * 0.14) * 3.5) < 2.1) continue;

      const baseY = getGroundY(tx, tz);
      const height = 2.6 + s3 * 2.4;

      for (let p = 0; p < ptsPerTree && idx < TOTAL_POINTS; p++) {
        const i3 = idx * 3;
        const ps = ((idx * 5381 + 12347) % 233280) / 233280;
        const ps2 = ((idx * 8191 + 54321) % 233280) / 233280;
        const hFrac = ps;
        const radius = (1.0 - hFrac * 0.85) * (0.95 + s3 * 0.4) * Math.sqrt(ps2);
        const angle = ps2 * Math.PI * 2 + p;

        positions[i3] = tx + Math.cos(angle) * radius;
        positions[i3 + 1] = baseY + 0.5 + hFrac * height;
        positions[i3 + 2] = tz + Math.sin(angle) * radius;
        kinds[idx] = 2.0;
        seeds[idx] = ps;
        sizes[idx] = 1.2 + ps2 * 0.9;
        idx++;
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const unif = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    };

    return { geometry: geo, uniforms: unif };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((state) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = reducedMotion ? 0 : state.clock.elapsedTime;
    matRef.current.uniforms.uScroll.value = THREE.MathUtils.lerp(
      matRef.current.uniforms.uScroll.value,
      scrollProgressRef.current ?? 0,
      reducedMotion ? 1.0 : 0.08
    );
    if (!reducedMotion) {
      matRef.current.uniforms.uMouse.value.lerp(state.pointer, 0.06);
    }
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={matRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
