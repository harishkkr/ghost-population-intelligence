import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Shared deterministic organic terrain heightfield (deep valley + ridges)
export function getValleyTerrainY(x, z) {
  const riverZ = Math.sin(x * 0.085) * 5.2 + Math.cos(x * 0.04) * 2.1;
  const distToRiver = Math.abs(z - riverZ);
  const valley = -1.6 * Math.exp(-(distToRiver * distToRiver) / 28.0);
  const ridge =
    Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.13) * 1.45 +
    Math.sin(x * 0.05 - z * 0.07) * 1.15 +
    Math.cos(x * 0.24 + z * 0.21) * 0.35;
  return valley + ridge;
}

// Organic site placement in 3 forested basins (no artificial 10x4 grid)
export function getOrganicSitePosition(site, idx) {
  const regionAngleBase =
    site.region === 'NORTH' ? -Math.PI * 0.65 : site.region === 'SOUTH' ? Math.PI * 0.55 : 0.0;
  const s1 = ((idx * 9301 + 49297) % 233280) / 233280;
  const s2 = ((idx * 7919 + 104729) % 233280) / 233280;
  const iso = site.initial_isolation ?? 0.5;

  const spreadX = (s1 - 0.5) * 34 + (iso - 0.5) * 8;
  const regionZ =
    site.region === 'NORTH' ? -13.5 : site.region === 'SOUTH' ? 13.5 : 0.0;
  const z = regionZ + (s2 - 0.5) * 10.5 + Math.sin(regionAngleBase + s1 * 3.14) * 2.2;
  const x = spreadX;
  const y = getValleyTerrainY(x, z);
  return [x, y, z];
}

const FOREST_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uMouse;
  uniform vec3 uCamPos;
  attribute float aKind;   // 0 = terrain/undergrowth, 1 = river, 2 = tree canopy/trunk
  attribute float aSeed;
  attribute float aSize;
  varying float vKind;
  varying float vSeed;
  varying float vScroll;
  varying float vDepth;
  varying float vY;

  void main() {
    vKind = aKind;
    vSeed = aSeed;
    vScroll = uScroll;

    vec3 pos = position;

    // Gentle organic canopy sway & river particle flow
    if (aKind > 0.5 && aKind < 1.5) {
      pos.x = mod(pos.x + 42.0 + uTime * 1.15, 84.0) - 42.0;
      pos.z = sin(pos.x * 0.085) * 5.2 + cos(pos.x * 0.04) * 2.1 + (aSeed - 0.5) * 2.6;
      pos.y = getValleyYApprox(pos.x, pos.z);
    } else if (aKind > 1.5) {
      float sway = sin(uTime * 0.65 + pos.x * 0.18 + aSeed * 8.0) * 0.08;
      pos.x += sway * max(0.0, pos.y * 0.25);
      pos.z += cos(uTime * 0.55 + pos.z * 0.18 + aSeed * 6.0) * 0.06 * max(0.0, pos.y * 0.25);
    }

    // Subtle mouse parallax
    pos.x += uMouse.x * (0.25 + aSeed * 0.25);
    pos.y += uMouse.y * 0.15;

    vY = pos.y;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = -mvPos.z;
    vDepth = dist;

    // Depth-of-field bokeh size modulation: crisp in mid-focus (10..26), softer far away
    float dofBlur = smoothstep(24.0, 52.0, dist) * 1.6;
    gl_PointSize = (aSize + dofBlur) * (128.0 / max(dist, 1.5));
    gl_Position = projectionMatrix * mvPos;
  }
`;

// Inject helper inside vertex shader cleanly
const FOREST_VERT_FINAL = FOREST_VERT.replace(
  'void main() {',
  `float getValleyYApprox(float x, float z) {
    float riverZ = sin(x * 0.085) * 5.2 + cos(x * 0.04) * 2.1;
    float d = abs(z - riverZ);
    return -1.6 * exp(-(d * d) / 28.0) + sin(x * 0.11 + 0.4) * cos(z * 0.13) * 1.45 + 0.12;
  }
  void main() {`
);

const FOREST_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vKind;
  varying float vSeed;
  varying float vScroll;
  varying float vDepth;
  varying float vY;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;

    // Depth-of-field soft disc falloff
    float softness = mix(0.08, 0.36, smoothstep(22.0, 50.0, vDepth));
    float alpha = smoothstep(0.5, softness, d);

    // Depth-dependent brightness attenuation
    float depthFade = 1.0 - smoothstep(18.0, 56.0, vDepth) * 0.72;

    // 4-state palette:
    // 0.00 - 0.28: OBSERVATORY (deep cyan/blue LiDAR forest + subtle amber canopy glints)
    // 0.28 - 0.56: BIAS ENGINE (scientific scan: thermal amber/orange highlights + cool slate)
    // 0.56 - 0.80: PSI VS P (emerald lower occupancy strata + cyan upper detection veil)
    // 0.80 - 1.00: FIELD AUDIT (charcoal/blue topography + emerald/amber intelligence)
    vec3 cyanBright  = vec3(0.22, 0.76, 0.98);
    vec3 cyanDeep    = vec3(0.05, 0.22, 0.42);
    vec3 amberHot    = vec3(0.98, 0.58, 0.14);
    vec3 amberDim    = vec3(0.45, 0.16, 0.04);
    vec3 emeraldCol  = vec3(0.20, 0.83, 0.60);
    vec3 slateCol    = vec3(0.52, 0.62, 0.70);

    float sBias  = smoothstep(0.20, 0.35, vScroll) * (1.0 - smoothstep(0.48, 0.60, vScroll));
    float sPsiP  = smoothstep(0.48, 0.60, vScroll) * (1.0 - smoothstep(0.76, 0.86, vScroll));
    float sAudit = smoothstep(0.76, 0.86, vScroll);

    vec3 obsCol = mix(cyanDeep, cyanBright, clamp(vY * 0.18 + 0.35 + vSeed * 0.3, 0.0, 1.0));
    if (vKind > 1.5 && vSeed > 0.86) {
      obsCol = mix(obsCol, amberHot, 0.65); // subtle amber forest glow
    }
    if (vKind > 0.5 && vKind < 1.5) {
      obsCol = mix(cyanBright, vec3(0.55, 0.94, 1.0), 0.5);
    }

    vec3 biasCol  = mix(amberDim, amberHot, clamp(vSeed * 0.8 + vY * 0.15, 0.0, 1.0));
    if (vKind < 0.5) biasCol = mix(slateCol * 0.45, biasCol, 0.35);

    vec3 psiPCol  = mix(emeraldCol * 0.75, cyanBright, smoothstep(-0.5, 4.5, vY));
    vec3 auditCol = mix(cyanDeep * 0.8, slateCol * 0.65, clamp(vY * 0.2 + 0.4, 0.0, 1.0));

    vec3 col = obsCol;
    col = mix(col, biasCol, sBias);
    col = mix(col, psiPCol, sPsiP);
    col = mix(col, auditCol, sAudit);

    float twinkle = 0.76 + 0.24 * sin(uTime * 1.3 + vSeed * 22.0);
    gl_FragColor = vec4(col, alpha * depthFade * twinkle * 0.72);
  }
`;

// Solid-to-particle transition shader for hero foreground trees
const SOLID_DISSOLVE_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormalW;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SOLID_DISSOLVE_FRAG = /* glsl */ `
  uniform float uScroll;
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  void main() {
    // Solid geometry dissolves upward into point-cloud as scan wave rises
    float scanLine = mix(-2.0, 10.0, fract(uScroll * 1.8 + 0.15));
    float diff = vWorldPos.y - scanLine;
    if (diff > 0.0) discard;

    float rim = pow(1.0 - abs(dot(vNormalW, vec3(0.0, 0.5, 0.86))), 2.0);
    float edgeGlow = smoothstep(-0.6, 0.0, diff);
    vec3 darkBark = vec3(0.03, 0.06, 0.09);
    vec3 scanCol = mix(vec3(0.22, 0.76, 0.98), vec3(0.98, 0.58, 0.14), smoothstep(0.25, 0.5, uScroll));

    vec3 col = mix(darkBark, scanCol, rim * 0.55 + edgeGlow * 0.95);
    gl_FragColor = vec4(col, 0.88);
  }
`;

export default function OrganicPointCloudForest({ scrollProgressRef, reducedMotion }) {
  const matRef = useRef();
  const solidMatRef = useRef();

  const { geometry, heroTrees } = useMemo(() => {
    const positions = [];
    const kinds = [];
    const seeds = [];
    const sizes = [];

    // 1. Irregular valley floor & undergrowth particles (confined within forest basin, radial fade)
    for (let i = 0; i < 6500; i++) {
      const s1 = ((i * 9301 + 49297) % 233280) / 233280;
      const s2 = ((i * 7919 + 104729) % 233280) / 233280;
      const s3 = ((i * 3571 + 19937) % 233280) / 233280;

      const angle = s1 * Math.PI * 2;
      const rad = Math.sqrt(s2) * 32;
      const x = Math.cos(angle) * rad;
      const z = Math.sin(angle) * rad;
      const riverZ = Math.sin(x * 0.085) * 5.2 + Math.cos(x * 0.04) * 2.1;
      const isRiver = Math.abs(z - riverZ) < 1.35;
      const y = getValleyTerrainY(x, z) + (isRiver ? 0.1 : s3 * 0.28);

      positions.push(x, y, z);
      kinds.push(isRiver ? 1.0 : 0.0);
      seeds.push(s3);
      sizes.push(isRiver ? 1.5 : 0.8 + s3 * 0.75);
    }

    // 2. Irregular organic multi-branch/canopy trees (160 trees within forest basin)
    const heroes = [];
    for (let t = 0; t < 160; t++) {
      const s1 = ((t * 4219 + 17389) % 233280) / 233280;
      const s2 = ((t * 6133 + 31991) % 233280) / 233280;
      const s3 = ((t * 2741 + 11213) % 233280) / 233280;

      const angle = s1 * Math.PI * 2;
      const rad = 4.0 + Math.sqrt(s2) * 28;
      const tx = Math.cos(angle) * rad;
      const tz = Math.sin(angle) * rad;
      const riverZ = Math.sin(tx * 0.085) * 5.2 + Math.cos(tx * 0.04) * 2.1;
      if (Math.abs(tz - riverZ) < 2.2) continue;

      const baseY = getValleyTerrainY(tx, tz);
      const height = 3.2 + s3 * 6.8; // varied 3.2m to 10m heights
      const isBroadleaf = s3 > 0.55;
      const ptsCount = Math.floor(45 + s3 * 55);

      if (t < 18 && Math.abs(tx) < 16 && Math.abs(tz) < 14) {
        heroes.push({ x: tx, y: baseY, z: tz, height, radius: 1.1 + s3 * 0.8 });
      }

      // Trunk points
      for (let k = 0; k < 14; k++) {
        const kf = k / 14;
        const leanX = Math.sin(t + kf * 2.0) * 0.18;
        positions.push(tx + leanX, baseY + kf * height * 0.72, tz);
        kinds.push(2.0);
        seeds.push(kf);
        sizes.push(1.1);
      }

      // Irregular multi-lobe canopy clusters
      const lobes = isBroadleaf ? 5 : 4;
      for (let p = 0; p < ptsCount; p++) {
        const ps1 = ((t * 313 + p * 5381) % 233280) / 233280;
        const ps2 = ((t * 719 + p * 8191) % 233280) / 233280;
        const lobeIdx = p % lobes;
        const lobeAngle = (lobeIdx / lobes) * Math.PI * 2 + s1 * 4.0;
        const lobeOff = isBroadleaf ? 0.65 + s3 * 0.7 : 0.25;

        const cx = tx + Math.cos(lobeAngle) * lobeOff;
        const cz = tz + Math.sin(lobeAngle) * lobeOff;
        const hFrac = ps1;
        const maxR = isBroadleaf
          ? (1.0 - Math.abs(hFrac - 0.5) * 1.1) * (1.4 + s3 * 1.1)
          : (1.0 - hFrac * 0.88) * (1.15 + s3 * 0.85);
        const r = maxR * Math.sqrt(ps2);
        const a = ps2 * Math.PI * 2 + p * 1.7;

        positions.push(
          cx + Math.cos(a) * r,
          baseY + height * (isBroadleaf ? 0.42 : 0.22) + hFrac * height * (isBroadleaf ? 0.62 : 0.82),
          cz + Math.sin(a) * r
        );
        kinds.push(2.0);
        seeds.push(ps1);
        sizes.push(0.95 + ps2 * 1.25);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('aKind', new THREE.Float32BufferAttribute(kinds, 1));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
    return { geometry: geo, heroTrees: heroes };
  }, []);

  const solidMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SOLID_DISSOLVE_VERT,
        fragmentShader: SOLID_DISSOLVE_FRAG,
        uniforms: { uTime: { value: 0 }, uScroll: { value: 0 } },
        transparent: true,
      }),
    []
  );

  useEffect(() => {
    return () => {
      geometry.dispose();
      solidMat.dispose();
    };
  }, [geometry, solidMat]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    const scroll = scrollProgressRef.current ?? 0;

    if (matRef.current) {
      matRef.current.uniforms.uTime.value = t;
      matRef.current.uniforms.uScroll.value = THREE.MathUtils.lerp(
        matRef.current.uniforms.uScroll.value,
        scroll,
        reducedMotion ? 1.0 : 0.08
      );
      if (!reducedMotion) {
        matRef.current.uniforms.uMouse.value.lerp(state.pointer, 0.05);
      }
    }
    solidMat.uniforms.uTime.value = t;
    solidMat.uniforms.uScroll.value = scroll;
  });

  return (
    <group>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial
          ref={matRef}
          vertexShader={FOREST_VERT_FINAL}
          fragmentShader={FOREST_FRAG}
          uniforms={{
            uTime: { value: 0 },
            uScroll: { value: 0 },
            uMouse: { value: new THREE.Vector2(0, 0) },
          }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
