import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const BIRD_COUNT = 18;

export function SurveyDrone({ scrollProgressRef }) {
  const droneRef = useRef();
  const rotorRefs = useRef([]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const scroll = scrollProgressRef.current ?? 0;

    if (droneRef.current) {
      // Drone patrols across NORTH -> CENTRAL -> SOUTH as scroll progresses
      const targetX = Math.sin(t * 0.45 + scroll * 4.0) * 9.5;
      const targetZ = THREE.MathUtils.lerp(-10, 10, scroll);
      const targetY = 5.4 + Math.sin(t * 1.4) * 0.35;

      droneRef.current.position.lerp(new THREE.Vector3(targetX, targetY, targetZ), delta * 2.5);
      droneRef.current.rotation.z = Math.cos(t * 0.45) * -0.12;
      droneRef.current.rotation.x = 0.08;
      droneRef.current.rotation.y = Math.atan2(Math.cos(t * 0.45), 1.0) * 0.4;
    }

    rotorRefs.current.forEach((rotor) => {
      if (rotor) rotor.rotation.y += delta * 28.0;
    });
  });

  const armOffsets = [
    [-0.65, 0.06, -0.65],
    [0.65, 0.06, -0.65],
    [-0.65, 0.06, 0.65],
    [0.65, 0.06, 0.65],
  ];

  return (
    <group ref={droneRef} position={[0, 5.4, -8]}>
      {/* Central LiDAR / Acoustic Sensor Chassis */}
      <mesh>
        <octahedronGeometry args={[0.36, 1]} />
        <meshStandardMaterial color="#182b30" metalness={0.85} roughness={0.2} />
      </mesh>

      {/* Glowing status core */}
      <mesh position={[0, 0.14, 0]}>
        <sphereGeometry args={[0.1, 12, 12]} />
        <meshBasicMaterial color="#4ef2b2" />
      </mesh>

      {/* 4 Rotor Arms & Spinning Blades */}
      {armOffsets.map((pos, idx) => (
        <group key={idx} position={pos}>
          <mesh position={[-pos[0] * 0.5, -0.02, -pos[2] * 0.5]} rotation={[0, Math.atan2(pos[0], pos[2]), 0]}>
            <boxGeometry args={[0.05, 0.04, 0.92]} />
            <meshStandardMaterial color="#2c474d" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh
            ref={(el) => {
              rotorRefs.current[idx] = el;
            }}
          >
            <cylinderGeometry args={[0.34, 0.34, 0.015, 16]} />
            <meshBasicMaterial color="#67d4ff" transparent opacity={0.42} wireframe />
          </mesh>
        </group>
      ))}

      {/* Downward LiDAR / Acoustic Scan Cone */}
      <mesh position={[0, -2.5, 0]}>
        <coneGeometry args={[2.1, 4.8, 24, 1, true]} />
        <meshBasicMaterial
          color="#4ef2b2"
          transparent
          opacity={0.08}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

export function WildlifeFlock() {
  const groupRef = useRef();

  const birds = useMemo(() => {
    return Array.from({ length: BIRD_COUNT }, (_, i) => ({
      radius: 5.5 + (i % 5) * 1.6,
      speed: 0.25 + (i % 4) * 0.08,
      phase: (i / BIRD_COUNT) * Math.PI * 2,
      yBase: 2.2 + (i % 6) * 0.55,
      isGhost: i % 3 === 0,
    }));
  }, []);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, idx) => {
      const b = birds[idx];
      if (!b) return;
      const a = t * b.speed + b.phase;
      child.position.set(
        Math.cos(a) * b.radius,
        b.yBase + Math.sin(t * 2.2 + b.phase) * 0.35,
        Math.sin(a) * (b.radius * 0.72)
      );
      child.rotation.y = -a;
      child.rotation.z = Math.sin(t * 7.0 + b.phase) * 0.28;
    });
  });

  return (
    <group ref={groupRef}>
      {birds.map((b, i) => (
        <mesh key={i}>
          <coneGeometry args={[0.11, 0.36, 4]} />
          <meshBasicMaterial
            color={b.isGhost ? '#f5a623' : '#67d4ff'}
            transparent
            opacity={b.isGhost ? 0.85 : 0.65}
          />
        </mesh>
      ))}
    </group>
  );
}
