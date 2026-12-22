import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PARTICLE_COUNT = 6000;

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uMouse;
  attribute vec3 aTargetA;
  attribute vec3 aTargetB;
  attribute vec3 aTargetC;
  attribute vec3 aTargetD;
  attribute float aSeed;
  attribute float aSize;
  varying float vSeed;
  varying float vScroll;

  void main() {
    vSeed = aSeed;
    vScroll = uScroll;

    // 4-stage smooth morph across the 0..1 scroll journey
    vec3 pos;
    if (uScroll < 0.33) {
      float t = smoothstep(0.0, 0.33, uScroll);
      pos = mix(aTargetA, aTargetB, t);
    } else if (uScroll < 0.66) {
      float t = smoothstep(0.33, 0.66, uScroll);
      pos = mix(aTargetB, aTargetC, t);
    } else {
      float t = smoothstep(0.66, 1.0, uScroll);
      pos = mix(aTargetC, aTargetD, t);
    }

    // Organic bioluminescent drift + mouse repulsion/swirl
    float angle = uTime * 0.25 + aSeed * 6.2831;
    pos.x += sin(angle + pos.z * 0.15) * 0.22;
    pos.y += cos(angle * 0.8 + pos.x * 0.15) * 0.18;
    pos.x += uMouse.x * (0.4 + aSeed * 0.8);
    pos.y += uMouse.y * (0.3 + aSeed * 0.5);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aSize * (160.0 / max(-mvPosition.z, 1.0));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying float vSeed;
  varying float vScroll;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;

    float alpha = smoothstep(0.5, 0.05, dist);
    float pulse = 0.65 + 0.35 * sin(uTime * 1.8 + vSeed * 18.0);

    // Emerald / Cyan / Ghost-Amber palette shifting with seed & scroll
    vec3 emerald = vec3(0.306, 0.949, 0.698);
    vec3 amber   = vec3(0.961, 0.651, 0.137);
    vec3 cyan    = vec3(0.404, 0.831, 1.000);

    vec3 col = mix(cyan, emerald, smoothstep(0.2, 0.8, vSeed));
    if (vSeed > 0.78) {
      col = mix(col, amber, 0.75 * (0.5 + 0.5 * sin(vScroll * 6.28 + vSeed * 10.0)));
    }

    gl_FragColor = vec4(col, alpha * pulse * 0.72);
  }
`;

export default function ParticleMorphField({ scrollProgressRef }) {
  const materialRef = useRef();

  const { geometry, uniforms } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const targetA = new Float32Array(PARTICLE_COUNT * 3);
    const targetB = new Float32Array(PARTICLE_COUNT * 3);
    const targetC = new Float32Array(PARTICLE_COUNT * 3);
    const targetD = new Float32Array(PARTICLE_COUNT * 3);
    const seeds = new Float32Array(PARTICLE_COUNT);
    const sizes = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      const seed = ((i * 9301 + 49297) % 233280) / 233280;
      const seed2 = ((i * 7919 + 104729) % 233280) / 233280;
      seeds[i] = seed;
      sizes[i] = 0.7 + seed2 * 1.9;

      // Target A: Swirling Canopy Biosphere (Disappearing / Hidden Wildlife)
      const phi = Math.acos(1 - 2 * seed);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const rA = 8.5 + seed2 * 6.5;
      targetA[i3] = rA * Math.sin(phi) * Math.cos(theta);
      targetA[i3 + 1] = rA * Math.cos(phi) * 0.65 + 3.5;
      targetA[i3 + 2] = rA * Math.sin(phi) * Math.sin(theta);

      // Target B: Acoustic / Sensor Wave Lattice (Detection Bias)
      const gx = (seed - 0.5) * 34;
      const gz = (seed2 - 0.5) * 26;
      const waveY = Math.sin(gx * 0.45) * Math.cos(gz * 0.45) * 2.4 + 2.5;
      targetB[i3] = gx;
      targetB[i3 + 1] = waveY;
      targetB[i3 + 2] = gz;

      // Target C: Topographic Forest Ridge Cloud (Occupancy psi & Habitat)
      const tx = (seed - 0.5) * 40;
      const tz = (seed2 - 0.5) * 30;
      const ridge =
        Math.sin(tx * 0.22) * Math.cos(tz * 0.25) * 1.6 +
        Math.sin(tx * 0.09 + tz * 0.11) * 1.1 +
        0.4;
      targetC[i3] = tx;
      targetC[i3 + 1] = ridge;
      targetC[i3 + 2] = tz;

      // Target D: Convergent Verification Beacon Streams (Audit Priorities)
      const colIdx = i % 3;
      const zBand = colIdx === 0 ? -9 : colIdx === 1 ? 0 : 9;
      const spireAngle = theta * 0.5;
      const spireR = 0.6 + (1.0 - seed2) * 5.5;
      targetD[i3] = Math.cos(spireAngle) * spireR + (colIdx - 1) * 6.0;
      targetD[i3 + 1] = seed2 * 8.0 + 0.5;
      targetD[i3 + 2] = zBand + Math.sin(spireAngle) * spireR * 0.7;

      positions[i3] = targetA[i3];
      positions[i3 + 1] = targetA[i3 + 1];
      positions[i3 + 2] = targetA[i3 + 2];
    }

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aTargetA', new THREE.BufferAttribute(targetA, 3));
    geo.setAttribute('aTargetB', new THREE.BufferAttribute(targetB, 3));
    geo.setAttribute('aTargetC', new THREE.BufferAttribute(targetC, 3));
    geo.setAttribute('aTargetD', new THREE.BufferAttribute(targetD, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const unif = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uMouse: { value: new THREE.Vector2(0, 0) },
    };

    return { geometry: geo, uniforms: unif };
  }, []);

  useFrame((state) => {
    if (!materialRef.current) return;
    materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    materialRef.current.uniforms.uScroll.value = THREE.MathUtils.lerp(
      materialRef.current.uniforms.uScroll.value,
      scrollProgressRef.current ?? 0,
      0.08
    );
    materialRef.current.uniforms.uMouse.value.lerp(state.pointer, 0.06);
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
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
