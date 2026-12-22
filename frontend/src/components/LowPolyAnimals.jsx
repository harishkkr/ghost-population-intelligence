import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getGroundY } from './ForestEnvironment';
import { computeSitePosition } from './SensorPosts';
import { getDemoAnimalInfo } from '../utils/speciesDemoMap';

function sampleAnimalPoints(type) {
  const pts = [];
  const addBox = (cx, cy, cz, sx, sy, sz, count) => {
    for (let i = 0; i < count; i++) {
      const r1 = ((i * 7919 + 101) % 1000) / 1000 - 0.5;
      const r2 = ((i * 4219 + 307) % 1000) / 1000 - 0.5;
      const r3 = ((i * 6133 + 709) % 1000) / 1000 - 0.5;
      pts.push(cx + r1 * sx, cy + r2 * sy, cz + r3 * sz);
    }
  };

  if (type === 'deer') {
    addBox(0, 0.45, 0, 0.32, 0.28, 0.7, 55);
    addBox(0, 0.75, 0.32, 0.14, 0.35, 0.16, 22);
    addBox(0, 0.94, 0.44, 0.18, 0.16, 0.26, 20);
    addBox(-0.1, 0.18, -0.22, 0.06, 0.36, 0.06, 10);
    addBox(0.1, 0.18, -0.22, 0.06, 0.36, 0.06, 10);
    addBox(-0.1, 0.18, 0.22, 0.06, 0.36, 0.06, 10);
    addBox(0.1, 0.18, 0.22, 0.06, 0.36, 0.06, 10);
  } else if (type === 'tiger') {
    addBox(0, 0.36, 0, 0.38, 0.3, 0.82, 65);
    addBox(0, 0.42, 0.46, 0.28, 0.26, 0.28, 28);
    addBox(0, 0.42, -0.5, 0.06, 0.08, 0.45, 14);
    addBox(-0.12, 0.14, -0.26, 0.08, 0.28, 0.08, 10);
    addBox(0.12, 0.14, -0.26, 0.08, 0.28, 0.08, 10);
    addBox(-0.12, 0.14, 0.26, 0.08, 0.28, 0.08, 10);
    addBox(0.12, 0.14, 0.26, 0.08, 0.28, 0.08, 10);
  } else if (type === 'fox') {
    addBox(0, 0.24, 0, 0.22, 0.2, 0.5, 45);
    addBox(0, 0.34, 0.28, 0.16, 0.16, 0.22, 20);
    addBox(0, 0.26, -0.34, 0.12, 0.12, 0.3, 18);
  } else if (type === 'snake') {
    for (let s = 0; s < 55; s++) {
      const f = s / 55;
      pts.push(Math.sin(f * Math.PI * 2.5) * 0.16, 0.08, (f - 0.5) * 0.95);
    }
  } else {
    // bird
    addBox(0, 0, 0, 0.12, 0.1, 0.3, 25);
    addBox(-0.18, 0.02, 0, 0.28, 0.04, 0.12, 18);
    addBox(0.18, 0.02, 0, 0.28, 0.04, 0.12, 18);
  }
  return new Float32Array(pts);
}

function PointCloudAnimal({ entity, reducedMotion }) {
  const groupRef = useRef();
  const soundWaveRef = useRef();

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(sampleAnimalPoints(entity.type), 3));
    return g;
  }, [entity.type]);

  useEffect(() => {
    return () => {
      geo.dispose();
    };
  }, [geo]);

  useFrame((state) => {
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    const { anchor, type, phase, radius } = entity;
    const speed = type === 'bird' ? 0.5 : type === 'snake' ? 0.32 : 0.22;
    const angle = t * speed + phase;

    const x = anchor[0] + Math.cos(angle) * radius;
    const z = anchor[2] + Math.sin(angle) * (radius * 0.75);
    const gy = getGroundY(x, z);
    const y = type === 'bird' ? gy + 2.8 + Math.sin(t * 2.2 + phase) * 0.4 : gy + 0.04;

    if (groupRef.current) {
      groupRef.current.position.set(x, y, z);
      groupRef.current.rotation.y = -angle;
    }

    if (soundWaveRef.current && entity.mode === 'heard') {
      const p = (t * 0.85 + phase) % 1;
      soundWaveRef.current.position.lerpVectors(
        new THREE.Vector3(x, y + 0.35, z),
        new THREE.Vector3(anchor[0], anchor[1] + 1.55, anchor[2]),
        p
      );
      const s = 0.55 + p * 0.95;
      soundWaveRef.current.scale.set(s, s, s);
      soundWaveRef.current.material.opacity = (1 - p) * 0.85;
    }
  });

  const isGhost = entity.mode === 'ghost';
  const isSeen = entity.mode === 'seen';

  const ptColor = isGhost ? '#f5a623' : isSeen ? '#4ef2b2' : '#67d4ff';

  return (
    <>
      <group ref={groupRef}>
        <points geometry={geo}>
          <pointsMaterial
            color={ptColor}
            size={isGhost ? 0.08 : 0.11}
            transparent
            opacity={isGhost ? 0.42 : 0.92}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </points>

        {/* Camera detection: Pheratech-style wireframe bounding box + telemetry tag */}
        {isSeen && (
          <group position={[0, entity.type === 'bird' ? 0 : 0.45, 0]}>
            <mesh>
              <boxGeometry args={[0.98, 0.98, 1.08]} />
              <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.85} />
            </mesh>
            {entity.showLabel && (
              <Html distanceFactor={20} position={[0, 0.8, 0]} center>
                <div
                  style={{
                    background: 'rgba(2, 6, 12, 0.9)',
                    border: '1px solid #38bdf8',
                    color: '#bfeaff',
                    padding: '2px 7px',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '10px',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                  }}
                >
                  {entity.speciesId} · {entity.animalLabel} · SEEN
                </div>
              </Html>
            )}
          </group>
        )}

        {/* Ghost population: faint see-through outline + "Possibly here" */}
        {isGhost && (
          <group position={[0, entity.type === 'bird' ? 0 : 0.42, 0]}>
            <mesh>
              <boxGeometry args={[0.92, 0.88, 1.0]} />
              <meshBasicMaterial color="#f5a623" wireframe transparent opacity={0.22} />
            </mesh>
            {entity.showLabel && (
              <Html distanceFactor={22} position={[0, 0.78, 0]} center>
                <div
                  style={{
                    background: 'rgba(18, 10, 3, 0.84)',
                    border: '1px dashed #f5a623',
                    color: '#ffd280',
                    padding: '2px 7px',
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: '10px',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                  }}
                >
                  {entity.speciesId} · {entity.animalLabel} · Possibly here
                </div>
              </Html>
            )}
          </group>
        )}
      </group>

      {entity.mode === 'heard' && (
        <mesh ref={soundWaveRef} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.22, 0.3, 18]} />
          <meshBasicMaterial color="#67d4ff" transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}
    </>
  );
}

export default function LowPolyAnimals({ sites, reducedMotion }) {
  const entities = useMemo(() => {
    if (!sites || sites.length === 0) return [];
    const counts = { NORTH: 0, CENTRAL: 0, SOUTH: 0 };
    const sitePositions = {};
    sites.forEach((site) => {
      const idx = counts[site.region] ?? 0;
      counts[site.region] = idx + 1;
      sitePositions[site.site_id] = computeSitePosition(site, idx);
    });

    const out = [];
    let labelBudget = 0;
    sites.slice(0, 18).forEach((site, sIdx) => {
      const anchor = sitePositions[site.site_id];
      if (!anchor) return;

      const seenId = site.seen_species_w3?.[0];
      if (seenId) {
        const info = getDemoAnimalInfo(seenId);
        out.push({
          key: `${site.site_id}-seen-${seenId}`,
          speciesId: seenId,
          animalLabel: info.animal,
          type: info.type,
          mode: 'seen',
          showLabel: labelBudget++ < 6,
          anchor,
          radius: 1.15,
          phase: sIdx * 0.7,
        });
      }

      const heardId = site.heard_species_w3?.[0];
      if (heardId && heardId !== seenId) {
        const info = getDemoAnimalInfo(heardId);
        out.push({
          key: `${site.site_id}-heard-${heardId}`,
          speciesId: heardId,
          animalLabel: info.animal,
          type: info.type,
          mode: 'heard',
          showLabel: false,
          anchor,
          radius: 1.45,
          phase: sIdx * 1.1 + 1.0,
        });
      }

      const ghostId = site.ghost_species_w3?.[0];
      if (ghostId) {
        const info = getDemoAnimalInfo(ghostId);
        out.push({
          key: `${site.site_id}-ghost-${ghostId}`,
          speciesId: ghostId,
          animalLabel: info.animal,
          type: info.type,
          mode: 'ghost',
          showLabel: labelBudget++ < 10,
          anchor,
          radius: 1.65,
          phase: sIdx * 1.4 + 2.2,
        });
      }
    });

    return out.slice(0, 28);
  }, [sites]);

  return (
    <group>
      {entities.map((entity) => (
        <PointCloudAnimal key={entity.key} entity={entity} reducedMotion={reducedMotion} />
      ))}
    </group>
  );
}
