import React, { useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Crosshair, Layers } from 'lucide-react';
import Card from '../ui/Card';
import { RESERVE_SECTORS, SIM_TAG } from '../../services/SimulationEngine';

const SPECIES_ICON = {
  'bengal-tiger': 'T',
  'asian-elephant': 'E',
  'indian-leopard': 'L',
  'sloth-bear': 'B',
  'gaur': 'G',
  'wild-boar': 'W',
  'spotted-deer': 'D',
};

const CAMERA_TRAP_NODES = [
  { id: 'CT-01', x: -48, y: -32 },
  { id: 'CT-02', x: 18, y: -52 },
  { id: 'CT-03', x: -10, y: -8 },
  { id: 'CT-04', x: 46, y: 20 },
  { id: 'CT-05', x: -34, y: 38 },
  { id: 'CT-06', x: 16, y: 54 },
];

const VILLAGE_MARKERS = [
  { id: 'VLG-E', label: 'East Buffer Village (Demo)', x: 82, y: 42 },
  { id: 'VLG-W', label: 'West Buffer Settlement (Demo)', x: -84, y: 34 },
];

export default function ReserveRadarPanel({
  tracks = [],
  selectedTrackId,
  onSelectTrack,
  regionFilter = 'ALL',
  reducedMotion = false,
}) {
  const [zoom, setZoom] = useState(1);
  const [selectedSector, setSelectedSector] = useState(null);
  const [hoveredTrack, setHoveredTrack] = useState(null);
  const [layers, setLayers] = useState({
    terrain: true,
    water: true,
    trails: true,
    watchtowers: true,
    wildlife: true,
  });

  const toggleLayer = (key) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const visibleTracks = tracks.filter(
    (t) => regionFilter === 'ALL' || t.region === regionFilter
  );
  const activeTrack =
    visibleTracks.find((t) => t.id === selectedTrackId) ?? visibleTracks[0] ?? null;

  return (
    <Card
      eyebrow={SIM_TAG}
      title="Tactical Forest Surveillance & 360° Reserve Radar"
      className="gpi-cmd-panel gpi-radar-hero-card"
    >
      {/* Top Toolbar: Zoom + Layer Toggles */}
      <div className="gpi-radar-toolbar">
        <div className="gpi-radar-layers" role="group" aria-label="Map layer toggles">
          <span className="gpi-layer-prefix">
            <Layers size={13} /> Layers:
          </span>
          {[
            ['terrain', 'Terrain'],
            ['water', 'Water'],
            ['trails', 'Trails'],
            ['watchtowers', 'Watchtowers'],
            ['wildlife', 'Wildlife'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`gpi-layer-btn ${layers[key] ? 'active' : ''}`}
              onClick={() => toggleLayer(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
          <span className="badge badge-amber">SCHEMATIC · {zoom.toFixed(2)}×</span>
          <button
            type="button"
            className="gpi-icon-btn"
            onClick={() => setZoom((z) => Math.min(2.0, Number((z + 0.25).toFixed(2))))}
            aria-label="Zoom in radar"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="gpi-icon-btn"
            onClick={() => setZoom((z) => Math.max(1.0, Number((z - 0.25).toFixed(2))))}
            aria-label="Zoom out radar"
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className="gpi-icon-btn"
            onClick={() => {
              setZoom(1);
              setSelectedSector(null);
            }}
            aria-label="Reset radar view"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* Large 600px+ Tactical SVG Map */}
      <div className="gpi-radar-stage">
        <svg
          viewBox="-115 -100 230 200"
          className="gpi-radar-svg-large"
          style={{ transform: `scale(${zoom})` }}
          role="img"
          aria-label="Simulated 360 degree tactical forest surveillance map"
        >
          <defs>
            <radialGradient id="tacticalBg" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#091a16" />
              <stop offset="65%" stopColor="#050e13" />
              <stop offset="100%" stopColor="#020508" />
            </radialGradient>
            <linearGradient id="tacticalSweep" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(78, 242, 178, 0.28)" />
              <stop offset="100%" stopColor="rgba(78, 242, 178, 0)" />
            </linearGradient>
            <pattern id="tacticalGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(103, 212, 255, 0.05)" strokeWidth="0.4" />
            </pattern>
          </defs>

          {/* 1. Dark topographic terrain backdrop & subtle GIS grid */}
          <rect x="-115" y="-100" width="230" height="200" fill="url(#tacticalBg)" />
          <rect x="-115" y="-100" width="230" height="200" fill="url(#tacticalGrid)" />

          {/* 2 & 3. Topographic contour lines + forest canopy coverage zones */}
          {layers.terrain && (
            <g>
              <path
                d="M-82,-48 Q-30,-84 32,-68 T88,-18 Q92,42 36,76 T-68,58 Q-96,8 -82,-48 Z"
                fill="rgba(22, 68, 44, 0.14)"
                stroke="rgba(78, 242, 178, 0.14)"
                strokeWidth="0.55"
              />
              <path
                d="M-64,-34 Q-18,-62 24,-46 T68,-8 Q70,32 22,56 T-48,40 Q-72,2 -64,-34 Z"
                fill="rgba(22, 74, 48, 0.16)"
                stroke="rgba(78, 242, 178, 0.12)"
                strokeWidth="0.5"
              />
              <path
                d="M-38,-18 Q-8,-38 20,-24 T42,6 Q38,28 8,36 T-34,18 Z"
                fill="rgba(26, 84, 54, 0.14)"
                stroke="rgba(78, 242, 178, 0.10)"
                strokeWidth="0.45"
              />
              {/* 4. Reserve sector boundaries (NORTH / CENTRAL / SOUTH) */}
              <line x1="-96" y1="-22" x2="96" y2="-22" stroke="rgba(103, 212, 255, 0.18)" strokeWidth="0.5" strokeDasharray="3 3" />
              <line x1="-96" y1="26" x2="96" y2="26" stroke="rgba(103, 212, 255, 0.18)" strokeWidth="0.5" strokeDasharray="3 3" />
              <text x="-106" y="-26" fill="rgba(103, 212, 255, 0.45)" fontSize="4.2" fontFamily="JetBrains Mono, monospace">NORTH SECTOR</text>
              <text x="-106" y="22" fill="rgba(103, 212, 255, 0.45)" fontSize="4.2" fontFamily="JetBrains Mono, monospace">CENTRAL SECTOR</text>
              <text x="-106" y="72" fill="rgba(103, 212, 255, 0.45)" fontSize="4.2" fontFamily="JetBrains Mono, monospace">SOUTH BUFFER</text>
            </g>
          )}

          {/* 5 & 6. River, stream overlays & waterholes */}
          {layers.water && (
            <g>
              <path
                d="M-104,-24 Q-48,-10 -8,6 T98,28"
                fill="none"
                stroke="rgba(103, 212, 255, 0.42)"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M-24,-78 Q-12,-42 -8,6"
                fill="none"
                stroke="rgba(103, 212, 255, 0.28)"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <ellipse cx="-16" cy="48" rx="12" ry="6.5" fill="rgba(103, 212, 255, 0.22)" stroke="rgba(103, 212, 255, 0.55)" strokeWidth="0.6" />
              <text x="-16" y="59" textAnchor="middle" fill="#67d4ff" fontSize="3.6" fontFamily="JetBrains Mono, monospace">WATERHOLE-A</text>
              <ellipse cx="44" cy="-24" rx="7" ry="4.5" fill="rgba(103, 212, 255, 0.18)" stroke="rgba(103, 212, 255, 0.45)" strokeWidth="0.5" />
            </g>
          )}

          {/* 8 & 9. Forest patrol paths & village boundary markers */}
          {layers.trails && (
            <g>
              <path
                d="M-66,52 L-34,-44 L32,-38 L38,12 L30,50 L-16,48 Z"
                fill="none"
                stroke="rgba(245, 166, 35, 0.22)"
                strokeWidth="0.7"
                strokeDasharray="2.5 2.5"
              />
              {VILLAGE_MARKERS.map((v) => (
                <g key={v.id} transform={`translate(${v.x}, ${v.y})`}>
                  <rect x="-3" y="-3" width="6" height="6" fill="rgba(245, 166, 35, 0.25)" stroke="#f5a623" strokeWidth="0.6" />
                  <text x="0" y="7" textAnchor="middle" fill="#f5a623" fontSize="3.4" fontFamily="JetBrains Mono, monospace">
                    {v.id}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* 12. Concentric radar range rings */}
          <circle cx="0" cy="0" r="92" fill="none" stroke="rgba(103, 212, 255, 0.24)" strokeWidth="0.6" />
          {[28, 56, 80].map((r) => (
            <circle
              key={r}
              cx="0"
              cy="0"
              r={r}
              fill="none"
              stroke="rgba(103, 212, 255, 0.14)"
              strokeWidth="0.45"
              strokeDasharray="2 2"
            />
          ))}
          <line x1="-94" y1="0" x2="94" y2="0" stroke="rgba(103, 212, 255, 0.1)" strokeWidth="0.4" />
          <line x1="0" y1="-94" x2="0" y2="94" stroke="rgba(103, 212, 255, 0.1)" strokeWidth="0.4" />

          {/* 13. Animated rotating 360-degree radar sweep */}
          {!reducedMotion && (
            <g className="gpi-radar-sweep">
              <path d="M0,0 L92,0 A92,92 0 0,0 74,-54 Z" fill="url(#tacticalSweep)" />
              <line x1="0" y1="0" x2="92" y2="0" stroke="rgba(78, 242, 178, 0.65)" strokeWidth="0.7" />
            </g>
          )}

          {/* 7 & 11. Watchtower & Camera-trap markers */}
          {layers.watchtowers && (
            <g>
              {RESERVE_SECTORS.map((sec) => {
                const isActiveSec = selectedSector?.id === sec.id;
                return (
                  <g
                    key={sec.id}
                    transform={`translate(${sec.x}, ${sec.y})`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedSector(sec)}
                  >
                    <polygon
                      points="0,-4 4,3 -4,3"
                      fill={isActiveSec ? '#4ef2b2' : 'rgba(103, 212, 255, 0.65)'}
                    />
                    <text
                      x="5.5"
                      y="1.5"
                      fill={isActiveSec ? '#4ef2b2' : '#9eb5b0'}
                      fontSize="4.1"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {sec.tower} ({sec.id})
                    </text>
                  </g>
                );
              })}

              {CAMERA_TRAP_NODES.map((ct) => (
                <g key={ct.id} transform={`translate(${ct.x}, ${ct.y})`}>
                  <rect x="-1.8" y="-1.8" width="3.6" height="3.6" rx="0.6" fill="#34d399" opacity="0.8" />
                  <text x="3.5" y="1.2" fill="rgba(52, 211, 153, 0.72)" fontSize="3.1" fontFamily="JetBrains Mono, monospace">
                    {ct.id}
                  </text>
                </g>
              ))}
            </g>
          )}

          {/* 10. Wildlife tracking trails & 7 species markers */}
          {layers.wildlife &&
            visibleTracks.map((tr) => {
              const pts = tr.trail.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
              const isSel = activeTrack?.id === tr.id;
              const code = SPECIES_ICON[tr.speciesId] ?? 'W';
              return (
                <g
                  key={tr.id}
                  style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHoveredTrack(tr)}
                  onMouseLeave={() => setHoveredTrack(null)}
                  onClick={() => {
                    onSelectTrack(tr);
                    setSelectedSector(null);
                  }}
                >
                  {layers.trails && (
                    <polyline
                      points={pts}
                      fill="none"
                      stroke={tr.color}
                      strokeWidth={isSel ? '1.3' : '0.85'}
                      strokeDasharray="2.4 1.8"
                      opacity={isSel ? 0.95 : 0.6}
                    />
                  )}
                  <circle
                    cx={tr.x}
                    cy={tr.y}
                    r={isSel ? '6.5' : '5.0'}
                    fill="none"
                    stroke={tr.color}
                    strokeWidth="0.6"
                    opacity={isSel ? 0.85 : 0.35}
                  />
                  <circle
                    cx={tr.x}
                    cy={tr.y}
                    r={isSel ? '4.0' : '3.2'}
                    fill={tr.color}
                    stroke="#020508"
                    strokeWidth="0.65"
                  />
                  <text
                    x={tr.x}
                    y={tr.y + 1.3}
                    textAnchor="middle"
                    fill="#020508"
                    fontSize="3.6"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {code}
                  </text>
                  <text
                    x={tr.x + 5.5}
                    y={tr.y + 1.3}
                    fill="#edf4f2"
                    fontSize="4.1"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {tr.speciesName}
                  </text>
                </g>
              );
            })}
        </svg>

        {/* Compact Hover Tooltip */}
        {hoveredTrack && (
          <div className="gpi-radar-tooltip">
            <strong style={{ color: hoveredTrack.color }}>{hoveredTrack.speciesName}</strong>
            <span>{hoveredTrack.sectorId} · {hoveredTrack.confidence}% conf · {hoveredTrack.status}</span>
          </div>
        )}
      </div>

      {/* Selected Wildlife / Sector Telemetry Footer Bar */}
      <div className="gpi-radar-footer-bar">
        {selectedSector ? (
          <>
            <div>
              <div className="kpi-label">Selected Sector (Simulated)</div>
              <strong>{selectedSector.id} · {selectedSector.name} ({selectedSector.region})</strong>
            </div>
            <div>
              <div className="kpi-label">Watchtower</div>
              <strong>{selectedSector.tower}</strong>
            </div>
            <div>
              <div className="kpi-label">Active Tracks</div>
              <strong>{visibleTracks.filter((t) => t.sectorId === selectedSector.id).length}</strong>
            </div>
          </>
        ) : activeTrack ? (
          <>
            <div>
              <div className="kpi-label">
                <Crosshair size={11} style={{ verticalAlign: '-1px', marginRight: '0.25rem' }} />
                Selected Species (Simulated)
              </div>
              <strong style={{ color: activeTrack.color }}>{activeTrack.speciesName}</strong>
            </div>
            <div>
              <div className="kpi-label">Sector</div>
              <strong>{activeTrack.sectorId} · {activeTrack.sectorName}</strong>
            </div>
            <div>
              <div className="kpi-label">Detection Source</div>
              <strong>{activeTrack.detectionSource}</strong>
            </div>
            <div>
              <div className="kpi-label">Confidence / Status</div>
              <strong>{activeTrack.confidence}% · {activeTrack.status}</strong>
            </div>
          </>
        ) : (
          <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
            No wildlife tracks in current region filter.
          </span>
        )}
      </div>
    </Card>
  );
}
