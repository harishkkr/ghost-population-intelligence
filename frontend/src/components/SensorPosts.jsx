import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getGroundY } from './ForestEnvironment';

const REGION_Z = {
  NORTH: -9,
  CENTRAL: 0,
  SOUTH: 9,
};

export function computeSitePosition(site, idxInRegion) {
  const zBase = REGION_Z[site.region] ?? 0;
  const col = idxInRegion % 10;
  const row = Math.floor(idxInRegion / 10);
  const x = (col - 4.5) * 3.1 + ((site.initial_isolation ?? 0.5) - 0.5) * 1.1;
  const z = zBase + (row - 1.5) * 2.15;
  const y = getGroundY(x, z);
  return [x, y, z];
}

function SiteIntelligenceMarker({ site, position, isSelected, onSelect, reducedMotion }) {
  const [hovered, setHovered] = useState(false);
  const pulseRingRef = useRef();

  const isGhostHotspot = (site.ghost_candidate_species_count ?? 0) >= 3;
  // Base ring colors: Green = selected in budget, Yellow = ghost hotspot, Blue = standard
  const ringColor = site.selected_in_budget
    ? '#4ef2b2'
    : isGhostHotspot
      ? '#f5a623'
      : '#67d4ff';

  const hasHeard = (site.heard_species_w3?.length ?? 0) > 0;

  useFrame((state) => {
    if (pulseRingRef.current && !reducedMotion) {
      const t = (state.clock.elapsedTime * 0.75 + position[0] * 0.2) % 1;
      const s = 0.55 + t * 1.15;
      pulseRingRef.current.scale.set(s, s, s);
      pulseRingRef.current.material.opacity = (1 - t) * (hasHeard ? 0.45 : 0.16);
    }
  });

  return (
    <group
      position={position}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(site);
      }}
    >
      {/* Subtle vertical intelligence beacon (no physical pole/box hardware) */}
      <mesh position={[0, 0.55, 0]}>
        <cylinderGeometry args={[0.015, 0.04, 1.1, 8]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={hovered || isSelected ? 0.75 : 0.28}
          depthWrite={false}
        />
      </mesh>

      {/* Floating data node orb */}
      <mesh position={[0, 1.12, 0]}>
        <sphereGeometry args={[hovered || isSelected ? 0.11 : 0.07, 10, 10]} />
        <meshBasicMaterial color={ringColor} />
      </mesh>

      {/* Subtle acoustic activity pulse ring */}
      <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
        <ringGeometry args={[0.32, 0.37, 20]} />
        <meshBasicMaterial color="#67d4ff" transparent opacity={0.22} side={THREE.DoubleSide} />
      </mesh>

      {/* Base status ring (Green / Yellow / Blue) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
        <ringGeometry args={[0.38, hovered || isSelected ? 0.62 : 0.52, 24]} />
        <meshBasicMaterial
          color={ringColor}
          transparent
          opacity={hovered || isSelected ? 0.95 : 0.72}
          side={THREE.DoubleSide}
        />
      </mesh>

      {hovered && (
        <Html distanceFactor={18} position={[0, 1.85, 0]} center>
          <div
            style={{
              background: 'rgba(2, 6, 10, 0.94)',
              border: `1px solid ${ringColor}`,
              borderRadius: '8px',
              padding: '0.5rem 0.75rem',
              color: '#edf4f2',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: '11px',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontWeight: 600, color: ringColor }}>
              {site.site_id} · {site.region}
            </div>
            <div>ψ_post W3: {(site.mean_psi_post_w3 * 100).toFixed(1)}%</div>
            <div>eff p W3: {(site.mean_effective_p_w3 * 100).toFixed(1)}%</div>
            <div>Seen: {site.seen_species_w3?.length ?? 0} · Heard: {site.heard_species_w3?.length ?? 0}</div>
            <div>Ghost candidates: {site.ghost_candidate_species_count}</div>
            <div>Audit cost: {site.audit_cost}</div>
          </div>
        </Html>
      )}
    </group>
  );
}

export default function SensorPosts({ sites, selectedSiteId, onSelectSite, reducedMotion }) {
  const positioned = useMemo(() => {
    const counts = { NORTH: 0, CENTRAL: 0, SOUTH: 0 };
    return (sites ?? []).map((site) => {
      const idx = counts[site.region] ?? 0;
      counts[site.region] = idx + 1;
      return {
        site,
        position: computeSitePosition(site, idx),
      };
    });
  }, [sites]);

  return (
    <group>
      {positioned.map(({ site, position }) => (
        <SiteIntelligenceMarker
          key={site.site_id}
          site={site}
          position={position}
          isSelected={site.site_id === selectedSiteId}
          onSelect={onSelectSite}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  );
}
