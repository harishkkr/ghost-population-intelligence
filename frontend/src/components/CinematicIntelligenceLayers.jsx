import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getOrganicSitePosition, getValleyTerrainY } from './OrganicPointCloudForest';

const CONTOUR_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// Subtle organic terrain contour lines integrated into actual valley geometry
const CONTOUR_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  varying vec3 vWorldPos;

  void main() {
    float elev = vWorldPos.y * 4.6 - uTime * 0.08;
    float cDist = abs(fract(elev - 0.5) - 0.5) / fwidth(elev);
    float contour = 1.0 - min(cDist, 1.0);

    float edgeFade = 1.0 - smoothstep(18.0, 36.0, length(vWorldPos.xz));
    vec3 blueCol = vec3(0.18, 0.70, 0.96);
    vec3 greenCol = vec3(0.20, 0.85, 0.60);
    vec3 col = mix(blueCol, greenCol, 0.4 + 0.4 * sin(vWorldPos.x * 0.1 + uScroll * 5.0));

    float strength = mix(0.22, 0.48, smoothstep(0.65, 0.92, uScroll));
    float alpha = contour * strength * edgeFade;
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
  uniform float uScroll;
  varying vec2 vUv;

  void main() {
    float horiz = 1.0 - abs(vUv.x - 0.5) * 2.0;
    float vert = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
    float pulse = 0.7 + 0.3 * sin(uTime * 1.8);
    vec3 cyan = vec3(0.22, 0.78, 0.98);
    vec3 amber = vec3(0.98, 0.58, 0.14);
    vec3 col = mix(cyan, amber, smoothstep(0.22, 0.45, uScroll) * (1.0 - smoothstep(0.55, 0.72, uScroll)));
    gl_FragColor = vec4(col, horiz * vert * pulse * 0.16);
  }
`;

const THERMAL_VERT = /* glsl */ `
  uniform float uTime;
  attribute float aIntensity;
  attribute float aSeed;
  varying float vIntensity;
  varying float vSeed;

  void main() {
    vIntensity = aIntensity;
    vSeed = aSeed;
    vec3 pos = position;
    pos.y += sin(uTime * 1.2 + aSeed * 12.0) * 0.12;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = (1.4 + aIntensity * 2.2) * (115.0 / max(-mvPos.z, 1.5));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const THERMAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  varying float vIntensity;
  varying float vSeed;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.04, d);
    float pulse = 0.65 + 0.35 * sin(uTime * 1.8 + vSeed * 16.0);
    vec3 col = mix(vec3(0.94, 0.42, 0.06), vec3(1.0, 0.72, 0.20), vIntensity);
    float stateBoost = 0.45 + 0.55 * smoothstep(0.18, 0.45, uScroll);
    gl_FragColor = vec4(col, glow * pulse * stateBoost * (0.35 + 0.45 * vIntensity));
  }
`;

const DETECTION_LAYER_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vPos;
  void main() {
    vec3 pos = position;
    pos.y += sin(pos.x * 0.16 + uTime * 0.8) * cos(pos.z * 0.16 + uTime * 0.6) * 0.45;
    vPos = pos;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = 1.45 * (110.0 / max(-mvPos.z, 1.5));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DETECTION_LAYER_FRAG = /* glsl */ `
  uniform float uVisibility;
  varying vec3 vPos;
  void main() {
    if (uVisibility < 0.02) discard;
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.1, d) * uVisibility * 0.55;
    float edge = 1.0 - smoothstep(14.0, 28.0, length(vPos.xz));
    gl_FragColor = vec4(0.22, 0.78, 0.98, alpha * edge);
  }
`;

export default function CinematicIntelligenceLayers({ sites, scrollProgressRef, reducedMotion }) {
  const contourMatRef = useRef();
  const beamGroupRef = useRef();
  const beamMatRef = useRef();
  const thermalMatRef = useRef();
  const detLayerMatRef = useRef();

  const contourGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(72, 52, 80, 60);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getValleyTerrainY(x, z) + 0.03);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Upper atmospheric detection-probability (p) layer for the "psi vs p" state
  const detLayerGeo = useMemo(() => {
    const pts = [];
    for (let x = -24; x <= 24; x += 1.4) {
      for (let z = -18; z <= 18; z += 1.4) {
        pts.push(x, 4.6, z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, []);

  // Data-driven amber/orange thermal hotspots tied strictly to real ghost_candidate_species_count
  const thermalGeo = useMemo(() => {
    const pts = [];
    const intensities = [];
    const seeds = [];

    (sites ?? []).forEach((site, idx) => {
      const ghostCount = site.ghost_candidate_species_count ?? 0;
      if (ghostCount <= 0) return;

      const [sx, sy, sz] = getOrganicSitePosition(site, idx);
      const norm = Math.min(1.0, ghostCount / 6.0);
      const clusterPts = 5 + ghostCount * 3;
      for (let k = 0; k < clusterPts; k++) {
        const a = (((idx * 37 + k * 7919) % 1000) / 1000) * Math.PI * 2;
        const r = (((idx * 19 + k * 4219) % 1000) / 1000) * (0.5 + norm * 1.1);
        const h = (((idx * 13 + k * 6133) % 1000) / 1000) * (0.4 + norm * 1.4);
        pts.push(sx + Math.cos(a) * r, sy + 0.25 + h, sz + Math.sin(a) * r);
        intensities.push(norm);
        seeds.push(((k * 3571 + idx) % 1000) / 1000);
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
      detLayerGeo.dispose();
      thermalGeo.dispose();
    };
  }, [contourGeo, detLayerGeo, thermalGeo]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    const scroll = scrollProgressRef.current ?? 0;

    if (contourMatRef.current) {
      contourMatRef.current.uniforms.uTime.value = t;
      contourMatRef.current.uniforms.uScroll.value = scroll;
    }
    if (beamMatRef.current) {
      beamMatRef.current.uniforms.uTime.value = t;
      beamMatRef.current.uniforms.uScroll.value = scroll;
    }
    if (thermalMatRef.current) {
      thermalMatRef.current.uniforms.uTime.value = t;
      thermalMatRef.current.uniforms.uScroll.value = scroll;
    }
    if (detLayerMatRef.current) {
      detLayerMatRef.current.uniforms.uTime.value = t;
      // Visible primarily during the "psi vs p" state (scroll 0.50 .. 0.85)
      const vis =
        THREE.MathUtils.smoothstep(scroll, 0.48, 0.60) *
        (1.0 - THREE.MathUtils.smoothstep(scroll, 0.76, 0.88));
      detLayerMatRef.current.uniforms.uVisibility.value = vis;
    }
    if (beamGroupRef.current) {
      const targetZ = THREE.MathUtils.lerp(-14, 14, scroll);
      beamGroupRef.current.position.z = THREE.MathUtils.lerp(
        beamGroupRef.current.position.z,
        targetZ,
        reducedMotion ? 1.0 : 0.06
      );
    }
  });

  return (
    <group>
      {/* Terrain contour lines integrated into actual valley geometry */}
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

      {/* Thin scanning beam moving through the forest with scroll */}
      <group ref={beamGroupRef} position={[0, 3.0, -14]}>
        <mesh rotation={[0.12, 0, 0]}>
          <planeGeometry args={[52, 6.8]} />
          <shaderMaterial
            ref={beamMatRef}
            vertexShader={BEAM_VERT}
            fragmentShader={BEAM_FRAG}
            uniforms={{ uTime: { value: 0 }, uScroll: { value: 0 } }}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>

      {/* Upper detection-probability (p) atmospheric layer for psi vs p */}
      <points geometry={detLayerGeo} frustumCulled={false}>
        <shaderMaterial
          ref={detLayerMatRef}
          vertexShader={DETECTION_LAYER_VERT}
          fragmentShader={DETECTION_LAYER_FRAG}
          uniforms={{ uTime: { value: 0 }, uVisibility: { value: 0 } }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Data-driven amber/orange thermal hotspots */}
      <points geometry={thermalGeo} frustumCulled={false}>
        <shaderMaterial
          ref={thermalMatRef}
          vertexShader={THERMAL_VERT}
          fragmentShader={THERMAL_FRAG}
          uniforms={{ uTime: { value: 0 }, uScroll: { value: 0 } }}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
