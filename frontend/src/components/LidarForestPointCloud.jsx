import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as THREE from 'three';

// Deterministic Mulberry32 PRNG (avoids linear LCG lattice rows/queues)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Relatively level natural woodland floor (no mountains, cliffs, or steep hills)
// Exported for Stage 2 wildlife & Stage 3 camera-trap ground alignment.
export function getForestFloorY(x, z) {
  return (
    Math.sin(x * 0.07 + 0.4) * Math.cos(z * 0.08) * 0.18 +
    Math.sin(x * 0.03 - z * 0.035) * 0.12
  );
}

// Procedural woodland soil, moss & fallen-leaf texture
function createWoodlandFloorTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#18241c';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2600; i++) {
    const x = (((i * 9301 + 49297) % 233280) / 233280) * size;
    const y = (((i * 7919 + 104729) % 233280) / 233280) * size;
    const r = 2 + (((i * 3571) % 100) / 100) * 10;
    const isMoss = i % 3 === 0;
    ctx.fillStyle = isMoss ? 'rgba(34, 72, 46, 0.30)' : 'rgba(44, 34, 24, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 1100; i++) {
    const x = (((i * 4219 + 17389) % 233280) / 233280) * size;
    const y = (((i * 6133 + 31991) % 233280) / 233280) * size;
    const rot = ((i * 2741) % 360) * (Math.PI / 180);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = i % 4 === 0 ? 'rgba(112, 70, 34, 0.52)' : 'rgba(62, 78, 38, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.needsUpdate = true;
  return tex;
}

// Procedural furrowed tree bark texture
function createBarkTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#473628';
  ctx.fillRect(0, 0, size, size);

  const rand = mulberry32(9911);
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 3.5;
    const h = 18 + rand() * 48;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(32, 22, 15, 0.55)' : 'rgba(92, 72, 54, 0.35)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 5);
  tex.needsUpdate = true;
  return tex;
}

// Procedural botanical leaf-sprig alpha texture (replaces polygonal blob canopies)
function createLeafSprigTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const rand = mulberry32(4422);

  // Woody central twig & side shoots
  ctx.strokeStyle = '#3d2f22';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.94);
  ctx.quadraticCurveTo(size * 0.48, size * 0.5, size * 0.51, size * 0.12);
  ctx.stroke();

  const drawLeaf = (cx, cy, angle, len, wid, col) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid, -len * 0.45, 0, -len);
    ctx.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
    ctx.fill();
    ctx.restore();
  };

  const greens = ['#1f4f33', '#275f3d', '#184028', '#2f6b44', '#225435'];

  // Dense natural leaf cluster along sub-twigs
  for (let i = 0; i < 140; i++) {
    const t = 0.12 + rand() * 0.8;
    const stemX = size * (0.5 + (rand() - 0.5) * 0.42 * Math.sin(t * Math.PI));
    const stemY = size * (0.9 - t * 0.78);
    const angle = (rand() - 0.5) * Math.PI * 1.4;
    const len = 28 + rand() * 38;
    const wid = 9 + rand() * 11;
    const col = greens[Math.floor(rand() * greens.length)];
    drawLeaf(stemX, stemY, angle, len, wid, col);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Procedural pinnate woodland fern frond alpha texture
function createFernTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = '#255233';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.96);
  ctx.quadraticCurveTo(size * 0.52, size * 0.5, size * 0.5, size * 0.06);
  ctx.stroke();

  for (let i = 0; i < 18; i++) {
    const frac = i / 18;
    const y = size * (0.88 - frac * 0.78);
    const span = (1.0 - frac * 0.78) * 76;
    const h = 11 - frac * 5;
    ctx.fillStyle = i % 2 === 0 ? '#245937' : '#2d6842';
    // Left & right pinnae
    ctx.beginPath();
    ctx.ellipse(size * 0.5 - span * 0.5, y, span * 0.5, h * 0.45, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(size * 0.5 + span * 0.5, y, span * 0.5, h * 0.45, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Build a curved multi-blade grass tuft geometry (replaces cone spikes)
function createGrassTuftGeometry() {
  const blades = [];
  const rand = mulberry32(7717);
  for (let b = 0; b < 6; b++) {
    const angle = (b / 6) * Math.PI * 2 + rand() * 0.4;
    const h = 0.26 + rand() * 0.22;
    const lean = 0.08 + rand() * 0.1;
    const w = 0.022;

    const geo = new THREE.BufferGeometry();
    const verts = new Float32Array([
      -w, 0, 0,
       w, 0, 0,
       w * 0.55, h * 0.55, lean * 0.45,
      -w * 0.55, h * 0.55, lean * 0.45,
      0, h, lean,
    ]);
    const indices = [0, 1, 2, 0, 2, 3, 3, 2, 4];
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.rotateY(angle);
    geo.translate(Math.cos(angle) * 0.04, 0, Math.sin(angle) * 0.04);
    geo.computeVertexNormals();
    blades.push(geo);
  }
  const merged = mergeGeometries(blades, false);
  blades.forEach((g) => g.dispose());
  return merged;
}

// Build a rosette of arched fern fronds for woodland shrubs/ferns
function createFernRosetteGeometry() {
  const fronds = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const p = new THREE.PlaneGeometry(0.75, 0.95, 2, 4);
    const pos = p.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v) + 0.475; // 0..0.95
      const frac = py / 0.95;
      pos.setY(v, py * 0.72);
      pos.setZ(v, frac * frac * 0.45); // natural outward arch
    }
    p.computeVertexNormals();
    p.rotateX(0.32);
    p.rotateY(angle);
    fronds.push(p);
  }
  const merged = mergeGeometries(fronds, false);
  fronds.forEach((g) => g.dispose());
  return merged;
}

// Build an organic curved trunk with root flare, primary & secondary branches,
// and crossed botanical leaf-sprig cards (zero spheres/icosahedrons/cones)
function buildRealisticTreeArchetype(seedIdx) {
  const rand = mulberry32(1000 + seedIdx * 313);
  const isConifer = seedIdx % 2 === 0;
  const height = isConifer ? 6.8 + rand() * 4.0 : 5.4 + rand() * 3.4;

  const woodParts = [];
  const leafCards = [];

  // 1. Curved organic trunk using TubeGeometry along a natural spline
  const trunkH = height * (isConifer ? 0.86 : 0.64);
  const leanX = (rand() - 0.5) * 0.55;
  const leanZ = (rand() - 0.5) * 0.55;
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.25, trunkH * 0.35, leanZ * 0.25),
    new THREE.Vector3(leanX * 0.7, trunkH * 0.7, leanZ * 0.7),
    new THREE.Vector3(leanX, trunkH, leanZ),
  ]);
  const trunkTube = new THREE.TubeGeometry(trunkCurve, 10, 0.16, 7, false);
  // Taper trunk radius from root flare at bottom to slender crown
  const tPos = trunkTube.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const y = tPos.getY(i);
    const frac = Math.min(1, Math.max(0, y / trunkH));
    const center = trunkCurve.getPointAt(frac);
    const flare = frac < 0.12 ? 1.45 - frac * 2.5 : 1.15 - frac * 0.78;
    tPos.setX(i, center.x + (tPos.getX(i) - center.x) * flare);
    tPos.setZ(i, center.z + (tPos.getZ(i) - center.z) * flare);
  }
  trunkTube.computeVertexNormals();
  woodParts.push(trunkTube);

  const addLeafCluster = (cx, cy, cz, clusterScale) => {
    // 3 intersecting angled leaf-sprig cards per branch tip for 3D volume
    for (let c = 0; c < 3; c++) {
      const card = new THREE.PlaneGeometry(clusterScale * 1.45, clusterScale * 1.35);
      card.rotateX((rand() - 0.5) * 0.75);
      card.rotateY((c / 3) * Math.PI + rand() * 0.5);
      card.rotateZ((rand() - 0.5) * 0.45);
      card.translate(cx, cy, cz);
      leafCards.push(card);
    }
  };

  // 2. Primary & secondary curved branches
  const branchCount = isConifer ? 8 : 6;
  for (let b = 0; b < branchCount; b++) {
    const frac = isConifer ? 0.28 + (b / branchCount) * 0.64 : 0.42 + (b / branchCount) * 0.45;
    const startPt = trunkCurve.getPointAt(frac);
    const yaw = (b / branchCount) * Math.PI * 2 + (rand() - 0.5) * 0.6;
    const bLen = isConifer
      ? (1.85 - frac * 1.2) * (0.85 + rand() * 0.35)
      : 1.5 + rand() * 0.9;
    const bRise = isConifer ? 0.18 + rand() * 0.35 : 0.75 + rand() * 0.65;

    const midPt = new THREE.Vector3(
      startPt.x + Math.cos(yaw) * bLen * 0.5,
      startPt.y + bRise * 0.45,
      startPt.z + Math.sin(yaw) * bLen * 0.5
    );
    const endPt = new THREE.Vector3(
      startPt.x + Math.cos(yaw) * bLen,
      startPt.y + bRise,
      startPt.z + Math.sin(yaw) * bLen
    );

    const bCurve = new THREE.CatmullRomCurve3([startPt, midPt, endPt]);
    const bTube = new THREE.TubeGeometry(bCurve, 5, 0.045 * (1.15 - frac * 0.5), 5, false);
    woodParts.push(bTube);

    addLeafCluster(endPt.x, endPt.y, endPt.z, isConifer ? 1.15 - frac * 0.4 : 1.35);
    addLeafCluster(midPt.x, midPt.y + 0.1, midPt.z, isConifer ? 0.95 - frac * 0.3 : 1.05);
  }

  // Top crown foliage
  const topPt = trunkCurve.getPointAt(1.0);
  addLeafCluster(topPt.x, topPt.y + 0.45, topPt.z, isConifer ? 0.95 : 1.45);

  const woodMerged = mergeGeometries(woodParts, false);
  const leafMerged = mergeGeometries(leafCards, false);
  woodParts.forEach((g) => g.dispose());
  leafCards.forEach((g) => g.dispose());

  return { woodGeo: woodMerged, leafGeo: leafMerged, height, trunkH };
}

const LIDAR_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uMouse;
  attribute float aPart;
  attribute float aSeed;
  attribute float aSize;
  varying float vPart;
  varying float vSeed;
  varying float vDepth;
  varying float vScanGlow;

  void main() {
    vPart = aPart;
    vSeed = aSeed;

    vec3 pos = position;
    if (aPart > 0.75) {
      pos.x += sin(uTime * 0.5 + pos.z * 0.2 + aSeed * 6.28) * 0.02;
    }
    pos.x += uMouse.x * 0.1;
    pos.y += uMouse.y * 0.05;

    float scanZ = mod(uTime * 3.4 + uScroll * 28.0, 68.0) - 34.0;
    float dist = abs(pos.z - scanZ);
    vScanGlow = exp(-(dist * dist) / 7.5);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vDepth = -mvPos.z;

    gl_PointSize = aSize * (1.0 + vScanGlow * 0.22) * (58.0 / max(vDepth, 2.5));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const LIDAR_FRAG = /* glsl */ `
  uniform float uTime;
  varying float vPart;
  varying float vSeed;
  varying float vDepth;
  varying float vScanGlow;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;

    float alpha = smoothstep(0.5, 0.15, d);
    float depthFade = 1.0 - smoothstep(18.0, 52.0, vDepth) * 0.85;

    vec3 deepBlue  = vec3(0.06, 0.24, 0.56);
    vec3 elecCyan  = vec3(0.16, 0.78, 0.98);
    vec3 turquoise = vec3(0.16, 0.84, 0.74);
    vec3 softWhite = vec3(0.90, 0.97, 1.00);

    vec3 col;
    float baseAlpha;
    if (vPart < 0.25) {
      col = mix(deepBlue * 0.6, turquoise * 0.55, vSeed * 0.5);
      baseAlpha = 0.30;
    } else if (vPart < 0.75) {
      col = mix(elecCyan, softWhite, 0.22 + vScanGlow * 0.55);
      baseAlpha = 0.68;
    } else {
      col = mix(deepBlue, elecCyan, 0.35 + vSeed * 0.55);
      col = mix(col, turquoise, vSeed * 0.35);
      col = mix(col, softWhite, vScanGlow * 0.45);
      baseAlpha = 0.46;
    }

    float pulse = 0.88 + 0.12 * sin(uTime * 0.8 + vSeed * 14.0);
    gl_FragColor = vec4(col, alpha * depthFade * pulse * (baseAlpha + vScanGlow * 0.22));
  }
`;

export default function LidarForestPointCloud({
  scrollProgressRef,
  reducedMotion,
  onTreeAnchorsReady,
}) {
  const matRef = useRef();
  const grassInstRef = useRef();
  const fernInstRef = useRef();
  const twigInstRef = useRef();

  const floorTex = useMemo(() => createWoodlandFloorTexture(), []);
  const barkTex = useMemo(() => createBarkTexture(), []);
  const leafTex = useMemo(() => createLeafSprigTexture(), []);
  const fernTex = useMemo(() => createFernTexture(), []);

  const grassGeo = useMemo(() => createGrassTuftGeometry(), []);
  const fernGeo = useMemo(() => createFernRosetteGeometry(), []);

  const groundGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(110, 110, 64, 64);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getForestFloorY(x, z));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const { pointsGeo, treeMeshes, grassTransforms, fernTransforms, twigTransforms } = useMemo(() => {
    const archetypes = [0, 1, 2, 3, 4].map((i) => buildRealisticTreeArchetype(i));

    const positions = [];
    const parts = [];
    const seeds = [];
    const sizes = [];

    const pushPt = (x, y, z, part, seed, size) => {
      positions.push(x, y, z);
      parts.push(part);
      seeds.push(seed);
      sizes.push(size);
    };

    // 1. Forest floor LiDAR scan points (5,000 pts)
    const floorRand = mulberry32(3031);
    for (let i = 0; i < 5000; i++) {
      const x = (floorRand() - 0.5) * 76;
      const z = (floorRand() - 0.5) * 76;
      const s3 = floorRand();
      pushPt(x, getForestFloorY(x, z) + 0.03, z, 0.0, s3, 0.72 + s3 * 0.42);
    }

    // 2. Sample surface points from the 5 realistic tree archetypes
    const sampledArchetypes = archetypes.map((arch) => {
      const woodMesh = new THREE.Mesh(arch.woodGeo);
      const leafMesh = new THREE.Mesh(arch.leafGeo);
      const woodSampler = new MeshSurfaceSampler(woodMesh).build();
      const leafSampler = new MeshSurfaceSampler(leafMesh).build();

      const woodPts = [];
      const leafPts = [];
      const v = new THREE.Vector3();

      for (let i = 0; i < 130; i++) {
        woodSampler.sample(v);
        woodPts.push([v.x, v.y, v.z]);
      }
      for (let i = 0; i < 160; i++) {
        leafSampler.sample(v);
        leafPts.push([v.x, v.y, v.z]);
      }
      return { ...arch, woodPts, leafPts };
    });

    // 3. Preserve the exact Stage 1.8 organic grove clustering
    const rand = mulberry32(20261222);
    const groves = [];
    for (let g = 0; g < 20; g++) {
      groves.push({
        cx: (rand() - 0.5) * 66,
        cz: -34 + rand() * 54,
        spread: 3.5 + rand() * 4.5,
      });
    }

    const solidTrees = [];
    const rotMat = new THREE.Matrix4();
    const tmpVec = new THREE.Vector3();
    const placedXZ = [];

    for (let t = 0; t < 135; t++) {
      let tx, tz;
      if (t < 110) {
        const grove = groves[t % groves.length];
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * grove.spread;
        tx = grove.cx + Math.cos(a) * r;
        tz = grove.cz + Math.sin(a) * r;
      } else {
        tx = (rand() - 0.5) * 68;
        tz = -32 + rand() * 50;
      }

      const distToCam = Math.hypot(tx - 5.5, tz - 19.5);
      if (distToCam < 6.5) continue;

      const tooClose = placedXZ.some(([px, pz]) => Math.hypot(tx - px, tz - pz) < 1.85);
      if (tooClose) continue;
      placedXZ.push([tx, tz]);

      const ty = getForestFloorY(tx, tz);
      const arch = sampledArchetypes[t % sampledArchetypes.length];
      const scale = distToCam < 13.0 ? 0.65 + rand() * 0.25 : 0.72 + rand() * 0.45;
      const rotY = rand() * Math.PI * 2;
      rotMat.makeRotationY(rotY);

      if (tz > -18) {
        solidTrees.push({
          key: t,
          woodGeo: arch.woodGeo,
          leafGeo: arch.leafGeo,
          pos: [tx, ty, tz],
          rotY,
          scale,
          trunkH: arch.trunkH * scale,
        });
      }

      for (let i = 0; i < arch.woodPts.length; i++) {
        const p = arch.woodPts[i];
        tmpVec.set(p[0] * scale, p[1] * scale, p[2] * scale).applyMatrix4(rotMat);
        pushPt(tx + tmpVec.x, ty + tmpVec.y, tz + tmpVec.z, 0.5, (i % 10) / 10, 0.95);
      }

      for (let i = 0; i < arch.leafPts.length; i++) {
        const p = arch.leafPts[i];
        tmpVec.set(p[0] * scale, p[1] * scale, p[2] * scale).applyMatrix4(rotMat);
        pushPt(tx + tmpVec.x, ty + tmpVec.y, tz + tmpVec.z, 1.0, (i % 13) / 13, 0.8 + rand() * 0.35);
      }
    }

    // 4. Curved grass blade tufts (no cones)
    const vegRand = mulberry32(8842);
    const grass = [];
    for (let g = 0; g < 420; g++) {
      const gx = (vegRand() - 0.5) * 46;
      const gz = -22 + vegRand() * 38;
      grass.push({
        x: gx,
        y: getForestFloorY(gx, gz),
        z: gz,
        scale: 0.7 + vegRand() * 0.85,
        rotY: vegRand() * Math.PI * 2,
      });
    }

    // 5. Woodland fern rosettes & low shrubs (no polygonal blobs)
    const ferns = [];
    for (let f = 0; f < 95; f++) {
      const fx = (vegRand() - 0.5) * 42;
      const fz = -18 + vegRand() * 32;
      ferns.push({
        x: fx,
        y: getForestFloorY(fx, fz),
        z: fz,
        scale: 0.65 + vegRand() * 0.7,
        rotY: vegRand() * Math.PI * 2,
      });
    }

    // 6. Occasional fallen twigs on the forest floor
    const twigs = [];
    for (let w = 0; w < 110; w++) {
      const wx = (vegRand() - 0.5) * 40;
      const wz = -18 + vegRand() * 32;
      twigs.push({
        x: wx,
        y: getForestFloorY(wx, wz) + 0.02,
        z: wz,
        scale: 0.6 + vegRand() * 0.9,
        rotY: vegRand() * Math.PI * 2,
      });
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    pGeo.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1));
    pGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
    pGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));

    return {
      pointsGeo: pGeo,
      treeMeshes: solidTrees,
      grassTransforms: grass,
      fernTransforms: ferns,
      twigTransforms: twigs,
    };
  }, []);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();

    grassTransforms.forEach((g, i) => {
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.rotY, 0);
      dummy.scale.set(g.scale, g.scale, g.scale);
      dummy.updateMatrix();
      grassInstRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (grassInstRef.current) grassInstRef.current.instanceMatrix.needsUpdate = true;

    fernTransforms.forEach((f, i) => {
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, f.rotY, 0);
      dummy.scale.set(f.scale, f.scale, f.scale);
      dummy.updateMatrix();
      fernInstRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (fernInstRef.current) fernInstRef.current.instanceMatrix.needsUpdate = true;

    twigTransforms.forEach((w, i) => {
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(Math.PI / 2, w.rotY, 0);
      dummy.scale.set(w.scale, w.scale, w.scale);
      dummy.updateMatrix();
      twigInstRef.current?.setMatrixAt(i, dummy.matrix);
    });
    if (twigInstRef.current) twigInstRef.current.instanceMatrix.needsUpdate = true;
  }, [grassTransforms, fernTransforms, twigTransforms]);

  useEffect(() => {
    if (onTreeAnchorsReady) {
      onTreeAnchorsReady(
        treeMeshes.map(({ key, pos, scale, trunkH }) => ({
          key,
          pos,
          scale,
          trunkH,
        }))
      );
    }
  }, [onTreeAnchorsReady, treeMeshes]);

  useEffect(() => {
    return () => {
      groundGeo.dispose();
      pointsGeo.dispose();
      grassGeo.dispose();
      fernGeo.dispose();
      floorTex.dispose();
      barkTex.dispose();
      leafTex.dispose();
      fernTex.dispose();
    };
  }, [groundGeo, pointsGeo, grassGeo, fernGeo, floorTex, barkTex, leafTex, fernTex]);

  useFrame((state) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = reducedMotion ? 0 : state.clock.elapsedTime;
    matRef.current.uniforms.uScroll.value = THREE.MathUtils.lerp(
      matRef.current.uniforms.uScroll.value,
      scrollProgressRef.current ?? 0,
      reducedMotion ? 1.0 : 0.08
    );
    if (!reducedMotion) {
      matRef.current.uniforms.uMouse.value.lerp(state.pointer, 0.05);
    }
  });

  return (
    <group>
      {/* Continuous natural woodland floor with soil, moss & fallen-leaf texture */}
      <mesh geometry={groundGeo} receiveShadow>
        <meshStandardMaterial map={floorTex} roughness={0.95} metalness={0.04} />
      </mesh>

      {/* Instanced curved grass blade tufts */}
      <instancedMesh ref={grassInstRef} args={[grassGeo, null, grassTransforms.length]}>
        <meshStandardMaterial color="#2a5e3d" roughness={0.85} side={THREE.DoubleSide} />
      </instancedMesh>

      {/* Instanced pinnate woodland fern rosettes */}
      <instancedMesh ref={fernInstRef} args={[fernGeo, null, fernTransforms.length]}>
        <meshStandardMaterial
          map={fernTex}
          alphaTest={0.4}
          roughness={0.85}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* Instanced fallen twigs */}
      <instancedMesh ref={twigInstRef} args={[null, null, twigTransforms.length]}>
        <cylinderGeometry args={[0.014, 0.022, 0.55, 5]} />
        <meshStandardMaterial color="#3c2d20" roughness={0.92} />
      </instancedMesh>

      {/* Realistic curved trunks (textured bark) & botanical leaf-sprig canopies */}
      {treeMeshes.map((t) => (
        <group key={t.key} position={t.pos} rotation={[0, t.rotY, 0]} scale={t.scale}>
          <mesh geometry={t.woodGeo} castShadow receiveShadow>
            <meshStandardMaterial map={barkTex} bumpMap={barkTex} bumpScale={0.035} roughness={0.9} />
          </mesh>
          <mesh geometry={t.leafGeo} castShadow receiveShadow>
            <meshStandardMaterial
              map={leafTex}
              alphaTest={0.42}
              roughness={0.82}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Surface-sampled 3D LiDAR point-cloud overlay following exact tree geometry */}
      <points geometry={pointsGeo} frustumCulled={false}>
        <shaderMaterial
          ref={matRef}
          vertexShader={LIDAR_VERT}
          fragmentShader={LIDAR_FRAG}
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
