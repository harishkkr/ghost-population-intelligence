import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getGroundY } from './ForestEnvironment';
import { computeSitePosition } from './SensorPosts';

const CONTOUR_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Combined animated terrain contour lines (blue/green) + procedural blue detection grid
const CONTOUR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  varying vec3 vWorldPos;

  void main() {
    // Topographic contour lines from elevation Y
    float elev = vWorldPos.y * 5.2 - uTime * 0.12;
    float cDist = abs(fract(elev - 0.5) - 0.5) / fwidth(elev);
    float contourLine = 1.0 - min(cDist, 1.0);

    // Blue detection grid across X/Z
    vec2 gridCoord = vWorldPos.xz * 0.48;
    vec2 gridDeriv = fwidth(gridCoord);
    vec2 gridDist = abs(fract(gridCoord - 0.5) - 0.5) / gridDeriv;
    float gridLine = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);

    // Fade at outer edges
    float edgeFade = 1.0 - smoothstep(14.0, 27.0, length(vWorldPos.xz));

    vec3 contourCol = mix(vec3(0.18, 0.72, 0.98), vec3(0.30, 0.95, 0.69), 0.45 + 0.35 * sin(uScroll * 6.2831));
    vec3 gridCol = vec3(0.14, 0.62, 0.95);

    float gridStrength = 0.22 + 0.25 * smoothstep(0.15, 0.65, uScroll);
    vec3 col = contourCol * contourLine * 0.55 + gridCol * gridLine * gridStrength;
    float alpha = (contourLine * 0.42 + gridLine * gridStrength) * edgeFade;

    if (alpha < 0.02) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float centerFade = 1.0 - abs(vUv.x - 0.5) * 2.0;
    float verticalFade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
    float pulse = 0.7 + 0.3 * sin(uTime * 2.2);
    vec3 col = mix(vec3(0.15, 0.75, 1.0), vec3(0.30, 0.95, 0.70), vUv.y);
    gl_FragColor = vec4(col, centerFade * verticalFade * pulse * 0.24);
  }
`;

const HOTSPOT_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aIntensity;
  attribute float aSeed;
  varying float vIntensity;
  varying float vSeed;

  void main() {
    vIntensity = aIntensity;
    vSeed = aSeed;
    vec3 pos = position;
    pos.y += sin(uTime * 1.4 + aSeed * 12.0) * 0.14;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = (1.6 + aIntensity * 2.2) * (120.0 / max(-mvPos.z, 1.0));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HOTSPOT_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vIntensity;
  varying float vSeed;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.02, d);
    float pulse = 0.65 + 0.35 * sin(uTime * 2.0 + vSeed * 14.0);
    vec3 col = mix(vec3(0.96, 0.45, 0.08), vec3(1.0, 0.72, 0.22), vIntensity);
    gl_FragColor = vec4(col, glow * pulse * (0.45 + 0.4 * vIntensity));
  }
`;

export default function CinematicTerrainEffects({ sites, scrollProgressRef, reducedMotion }) {
  const contourMatRef = useRef();
  const beamGroupRef = useRef();
  const beamMatRef = useRef();
  const hotspotMatRef = useRef();

  const contourGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(54, 40, 72, 54);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getGroundY(x, z) + 0.04);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Data-driven orange thermal hotspot clusters tied strictly to real ghost_candidate_species_count
  const hotspotGeo = useMemo(() => {
    const counts = { NORTH: 0, CENTRAL: 0, SOUTH: 0 };
    const pts = [];
    const intensities = [];
    const seeds = [];

    (sites ?? []).forEach((site, sIdx) => {
      const idx = counts[site.region] ?? 0;
      counts[site.region] = idx + 1;
      const ghostCount = site.ghost_candidate_species_count ?? 0;
      if (ghostCount <= 0) return;

      const [sx, sy, sz] = computeSitePosition(site, idx);
      const normIntensity = Math.min(1.0, ghostCount / 6.0);
      const clusterSize = 4 + ghostCount * 3;

      for (let k = 0; k < clusterSize; k++) {
        const a = ((sIdx * 31 + k * 7919) % 1000) / 1000 * Math.PI * 2;
        const r = (((sIdx * 17 + k * 4219) % 1000) / 1000) * (0.4 + normIntensity * 0.9);
        const h = (((sIdx * 13 + k * 6133) % 1000) / 1000) * (0.5 + normIntensity * 1.1);
        pts.push(sx + Math.cos(a) * r, sy + 0.2 + h, sz + Math.sin(a) * r);
        intensities.push(normIntensity);
        seeds.push(((k * 3571 + sIdx) % 1000) / 1000);
      }
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.setAttribute('aIntensity', new THREE.Float32BufferAttribute(intensities, 1));
    geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    return geo;
  }, [sites]);

  useEffect(() => {
    return () => {
      contourGeo.dispose();
      hotspotGeo.dispose();
    };
  }, [contourGeo, hotspotGeo]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    const scroll = scrollProgressRef.current ?? 0;

    if (contourMatRef.current) {
      contourMatRef.current.uniforms.uTime.value = t;
      contourMatRef.current.uniforms.uScroll.value = scroll;
    }
    if (beamMatRef.current) {
      beamMatRef.current.uniforms.uTime.value = t;
    }
    if (hotspotMatRef.current) {
      hotspotMatRef.current.uniforms.uTime.value = t;
    }
    if (beamGroupRef.current) {
      // Scanning beam sweeps across NORTH (-11) -> SOUTH (+11) synchronized with scroll
      const targetZ = THREE.MathUtils.lerp(-11, 11, scroll);
      beamGroupRef.current.position.z = THREE.MathUtils.lerp(
        beamGroupRef.current.position.z,
        targetZ,
        reducedMotion ? 1.0 : 0.08
      );
    }
  });

  return (
    <group>
      {/* Animated terrain contour lines + blue detection grid */}
      <mesh geometry={contourGeo}>
        <shaderMaterial
          ref={contourMatRef}
          vertexShader={CONTOUR_VERT}
          fragmentShader={CONTOUR_FRAG}
          uniforms={{ uTime: { value: 0 }, uScroll: { value: 0 } }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Scroll-synchronized scanning beam */}
      <group ref={beamGroupRef} position={[0, 2.8, -11]}>
        <mesh rotation={[0.18, 0, 0]}>
          <planeGeometry args={[42, 6.2]} />
          <shaderMaterial
            ref={beamMatRef}
            vertexShader={BEAM_VERT}
            fragmentShader={BEAM_FRAG}
            uniforms={{ uTime: { value: 0 } }}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>

      {/* Data-driven orange thermal hotspot clusters */}
      <points geometry={hotspotGeo} frustumCulled={false}>
        <shaderMaterial
          ref={hotspotMatRef}
          vertexShader={HOTSPOT_VERT}
          fragmentShader={HOTSPOT_FRAG}
          uniforms={{ uTime: { value: 0 } }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
