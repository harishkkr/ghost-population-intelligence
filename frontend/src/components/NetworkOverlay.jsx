import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { computeSitePosition } from './SensorPosts';

const HUBS = {
  NORTH: [0, 0.8, -9],
  CENTRAL: [0, 0.8, 0],
  SOUTH: [0, 0.8, 9],
};

export default function NetworkOverlay({ sites }) {
  const { segments, hubList } = useMemo(() => {
    const counts = { NORTH: 0, CENTRAL: 0, SOUTH: 0 };
    const lines = [];
    (sites ?? []).forEach((site) => {
      const idx = counts[site.region] ?? 0;
      counts[site.region] = idx + 1;
      const pos = computeSitePosition(site, idx);
      const hub = HUBS[site.region] ?? HUBS.CENTRAL;
      if (site.selected_in_budget || idx % 3 === 0) {
        lines.push({
          key: site.site_id,
          points: [hub, [pos[0], pos[1] + 0.15, pos[2]]],
          color: site.selected_in_budget ? '#4ef2b2' : '#2a4a5e',
          opacity: site.selected_in_budget ? 0.55 : 0.22,
        });
      }
    });
    return {
      segments: lines,
      hubList: Object.entries(HUBS),
    };
  }, [sites]);

  return (
    <group>
      {hubList.map(([region, pos]) => (
        <mesh key={region} position={pos} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.75, 6]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.45} />
        </mesh>
      ))}
      {segments.map((seg) => (
        <Line
          key={seg.key}
          points={seg.points}
          color={seg.color}
          transparent
          opacity={seg.opacity}
          lineWidth={1}
        />
      ))}
    </group>
  );
}
