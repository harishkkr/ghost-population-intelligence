import React, { useMemo, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { getOrganicSitePosition } from './OrganicPointCloudForest';

function SparseMarker({ site, position, isSelected, isFocusNode, onSelect }) {
  const [hovered, setHovered] = useState(false);

  const isGhostHotspot = (site.ghost_candidate_species_count ?? 0) >= 3;
  const color = site.selected_in_budget
    ? '#34d399'
    : isGhostHotspot
      ? '#f5a623'
      : '#38bdf8';

  const showHalo = hovered || isSelected || site.selected_in_budget;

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
      {/* Subtle organic data pinpoint (no vertical sensor poles or bulky hardware) */}
      <mesh position={[0, 0.22, 0]}>
        <sphereGeometry args={[hovered || isSelected ? 0.14 : isFocusNode ? 0.09 : 0.055, 8, 8]} />
        <meshBasicMaterial color={color} transparent opacity={showHalo ? 0.95 : 0.55} />
      </mesh>

      {/* Restrained hair-thin ring ONLY on budget-selected, hovered, or clicked sites */}
      {showHalo && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <ringGeometry args={[0.32, 0.36, 24]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={hovered || isSelected ? 0.9 : 0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {hovered && (
        <Html distanceFactor={18} position={[0, 0.95, 0]} center>
          <div
            style={{
              background: 'rgba(2, 4, 6, 0.94)',
              border: `1px solid ${color}`,
              borderRadius: '6px',
              padding: '0.45rem 0.7rem',
              color: '#edf4f2',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: '11px',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontWeight: 600, color }}>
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

export default function SparseSiteMarkers({ sites, selectedSiteId, onSelectSite }) {
  const positioned = useMemo(
    () =>
      (sites ?? []).map((site, idx) => ({
        site,
        position: getOrganicSitePosition(site, idx),
        isFocusNode: site.selected_in_budget || (site.ghost_candidate_species_count ?? 0) >= 4,
      })),
    [sites]
  );

  return (
    <group>
      {positioned.map(({ site, position, isFocusNode }) => (
        <SparseMarker
          key={site.site_id}
          site={site}
          position={position}
          isSelected={site.site_id === selectedSiteId}
          isFocusNode={isFocusNode}
          onSelect={onSelectSite}
        />
      ))}
    </group>
  );
}
