// Local Simulation Engine for BEYOND THE CANOPY — ALL-WILDLIFE FOREST COMMAND
// Strictly demonstration-only: never modifies verified datasets or backend APIs.

export const SIM_TAG = 'SIMULATED DEMO — NO LIVE GPS / IOT CONNECTED';

export const RESERVE_SECTORS = [
  { id: 'SEC-N1', name: 'North Canopy Ridge', region: 'NORTH', x: -34, y: -44, tower: 'WT-01' },
  { id: 'SEC-N2', name: 'North River Bend', region: 'NORTH', x: 32, y: -38, tower: 'WT-02' },
  { id: 'SEC-C1', name: 'Central Salt Lick', region: 'CENTRAL', x: -24, y: 6, tower: 'WT-03' },
  { id: 'SEC-C2', name: 'Central Bamboo Corridor', region: 'CENTRAL', x: 38, y: 12, tower: 'WT-04' },
  { id: 'SEC-S1', name: 'South Waterhole Basin', region: 'SOUTH', x: -16, y: 48, tower: 'WT-05' },
  { id: 'SEC-S2', name: 'South Buffer Boundary', region: 'SOUTH', x: 30, y: 50, tower: 'WT-06' },
];

export const RESERVE_SPECIES = [
  { id: 'bengal-tiger', name: 'Bengal Tiger', color: '#f5a623', defaultCategory: 'Wildlife vocalization', freqHz: 185 },
  { id: 'asian-elephant', name: 'Asian Elephant', color: '#67d4ff', defaultCategory: 'Elephant rumble', freqHz: 28 },
  { id: 'indian-leopard', name: 'Indian Leopard', color: '#fb7185', defaultCategory: 'Wildlife vocalization', freqHz: 340 },
  { id: 'sloth-bear', name: 'Sloth Bear', color: '#a78bfa', defaultCategory: 'Distress call', freqHz: 520 },
  { id: 'gaur', name: 'Gaur', color: '#34d399', defaultCategory: 'Wildlife vocalization', freqHz: 140 },
  { id: 'wild-boar', name: 'Wild Boar', color: '#94a3b8', defaultCategory: 'Wildlife vocalization', freqHz: 410 },
  { id: 'spotted-deer', name: 'Spotted Deer', color: '#22d3ee', defaultCategory: 'Bird alarm call', freqHz: 1480 },
];

export const ACOUSTIC_CATEGORIES = [
  { label: 'Elephant rumble', severity: 'advisory', freqRange: '14–38 Hz', baseDb: 78 },
  { label: 'Wildlife vocalization', severity: 'advisory', freqRange: '120–620 Hz', baseDb: 66 },
  { label: 'Bird alarm call', severity: 'warning', freqRange: '1.2–3.4 kHz', baseDb: 72 },
  { label: 'Distress call', severity: 'warning', freqRange: '480–1.8 kHz', baseDb: 81 },
  { label: 'Gunshot', severity: 'critical', freqRange: '800–4.2 kHz', baseDb: 112 },
  { label: 'Chainsaw', severity: 'critical', freqRange: '180–950 Hz', baseDb: 98 },
];

// Documented transparent demo fusion formula
export function computeCompositeConfidence(visual, acoustic, seismic) {
  const composite = 0.42 * visual + 0.35 * acoustic + 0.23 * seismic;
  const rounded = Math.round(composite);
  const threatLevel =
    rounded >= 82 ? 'CRITICAL' : rounded >= 65 ? 'ELEVATED' : 'MONITORING';
  return { composite: rounded, threatLevel };
}

export function createInitialSimulationState() {
  const now = new Date().toISOString();
  const tracks = RESERVE_SPECIES.map((sp, idx) => {
    const sector = RESERVE_SECTORS[idx % RESERVE_SECTORS.length];
    const angle = (idx / RESERVE_SPECIES.length) * Math.PI * 2;
    const x = Math.max(-72, Math.min(72, sector.x + Math.cos(angle) * 10));
    const y = Math.max(-72, Math.min(72, sector.y + Math.sin(angle) * 10));
    const visual = 62 + ((idx * 11) % 30);
    const acoustic = 58 + ((idx * 17) % 32);
    const seismic = 48 + ((idx * 13) % 35);
    const { composite } = computeCompositeConfidence(visual, acoustic, seismic);

    return {
      id: `TRK-${sp.id}`,
      speciesId: sp.id,
      speciesName: sp.name,
      color: sp.color,
      sectorId: sector.id,
      sectorName: sector.name,
      region: sector.region,
      x,
      y,
      trail: [
        [x - 8, y + 6],
        [x - 4, y + 3],
        [x, y],
      ],
      detectionSource: idx % 2 === 0 ? 'Camera Trap + Bioacoustic' : 'Thermal/IR + Seismic',
      visualConf: visual,
      acousticConf: acoustic,
      seismicConf: seismic,
      confidence: composite,
      status: idx === 1 ? 'Boundary Approach' : 'Active Foraging',
      simTag: SIM_TAG,
    };
  });

  const alerts = [
    {
      id: 'ALT-1001',
      groupKey: 'asian-elephant|SEC-S2|boundary',
      speciesName: 'Asian Elephant',
      sectorId: 'SEC-S2',
      title: 'Buffer Boundary Approach',
      category: 'Elephant rumble',
      severity: 'warning',
      source: 'Bioacoustic + Seismic PIR',
      confidence: 81,
      timestamp: now,
      count: 1,
      state: 'open',
      simTag: SIM_TAG,
    },
    {
      id: 'ALT-1002',
      groupKey: 'spotted-deer|SEC-N1|alarm',
      speciesName: 'Spotted Deer',
      sectorId: 'SEC-N1',
      title: 'Canopy Alarm Call Cluster',
      category: 'Bird alarm call',
      severity: 'advisory',
      source: 'Bioacoustic Array',
      confidence: 72,
      timestamp: now,
      count: 1,
      state: 'open',
      simTag: SIM_TAG,
    },
  ];

  const hardwareNodes = [
    { id: 'NODE-CAM', label: 'Camera Traps (120 units)', online: 114, total: 120, battery: 82, signal: 88, heartbeat: now },
    { id: 'NODE-THM', label: 'Thermal / IR Sensors', online: 23, total: 24, battery: 76, signal: 84, heartbeat: now },
    { id: 'NODE-MIC', label: 'Bioacoustic Microphones', online: 58, total: 60, battery: 79, signal: 91, heartbeat: now },
    { id: 'NODE-PIR', label: 'Seismic / PIR Nodes', online: 44, total: 48, battery: 71, signal: 78, heartbeat: now },
    { id: 'NODE-GW', label: 'Watchtower Gateways', online: 6, total: 6, battery: 94, signal: 96, heartbeat: now },
    { id: 'NODE-RNG', label: 'Ranger Patrol Telemetry', online: 4, total: 5, battery: 87, signal: 85, heartbeat: now },
  ];

  return {
    tickCount: 0,
    tracks,
    alerts,
    hardwareNodes,
    acousticEvent: {
      speciesId: 'asian-elephant',
      speciesName: 'Asian Elephant',
      category: 'Elephant rumble',
      freqHz: 28,
      freqRange: '14–38 Hz',
      intensityDb: 78,
      confidence: 84,
      severity: 'advisory',
      timestamp: now,
      simTag: SIM_TAG,
    },
  };
}

export function stepSimulationState(prev, rngSeed = Date.now()) {
  const nextTick = prev.tickCount + 1;
  const now = new Date().toISOString();

  // Deterministic pseudo-random helper per tick
  const rand = (offset) => {
    const x = Math.sin(nextTick * 12.9898 + offset * 78.233 + (rngSeed % 997)) * 43758.5453;
    return x - Math.floor(x);
  };

  // 1. Move wildlife tracks along schematic coordinates
  const nextTracks = prev.tracks.map((tr, idx) => {
    const dx = (rand(idx * 3 + 1) - 0.5) * 9.0;
    const dy = (rand(idx * 3 + 2) - 0.5) * 9.0;
    const nx = Math.max(-76, Math.min(76, tr.x + dx));
    const ny = Math.max(-76, Math.min(76, tr.y + dy));

    // Nearest schematic sector
    let nearest = RESERVE_SECTORS[0];
    let bestD = Infinity;
    for (const sec of RESERVE_SECTORS) {
      const d = Math.hypot(nx - sec.x, ny - sec.y);
      if (d < bestD) {
        bestD = d;
        nearest = sec;
      }
    }

    const visual = Math.max(40, Math.min(98, Math.round(tr.visualConf + (rand(idx + 20) - 0.5) * 10)));
    const acoustic = Math.max(38, Math.min(98, Math.round(tr.acousticConf + (rand(idx + 40) - 0.5) * 12)));
    const seismic = Math.max(30, Math.min(96, Math.round(tr.seismicConf + (rand(idx + 60) - 0.5) * 10)));
    const { composite } = computeCompositeConfidence(visual, acoustic, seismic);

    return {
      ...tr,
      x: nx,
      y: ny,
      sectorId: nearest.id,
      sectorName: nearest.name,
      region: nearest.region,
      trail: [...tr.trail.slice(-5), [nx, ny]],
      visualConf: visual,
      acousticConf: acoustic,
      seismicConf: seismic,
      confidence: composite,
    };
  });

  // 2. Generate a new simulated acoustic event
  const spIdx = Math.floor(rand(99) * RESERVE_SPECIES.length);
  const sp = RESERVE_SPECIES[spIdx];
  const catRoll = rand(105);
  const cat =
    catRoll > 0.86
      ? ACOUSTIC_CATEGORIES[4 + Math.floor(rand(109) * 2)] // Gunshot or Chainsaw (critical)
      : catRoll > 0.58
        ? ACOUSTIC_CATEGORIES[2 + Math.floor(rand(113) * 2)] // Bird alarm / Distress (warning)
        : ACOUSTIC_CATEGORIES[Math.floor(rand(117) * 2)]; // Elephant rumble / Vocalization (advisory)

  const acousticEvent = {
    speciesId: sp.id,
    speciesName: sp.name,
    category: cat.label,
    freqHz: Math.round(sp.freqHz * (0.85 + rand(121) * 0.3)),
    freqRange: cat.freqRange,
    intensityDb: Math.round(cat.baseDb + (rand(125) - 0.5) * 8),
    confidence: Math.round(64 + rand(129) * 32),
    severity: cat.severity,
    timestamp: now,
    simTag: SIM_TAG,
  };

  // 3. Emit or group alert (with duplicate grouping on groupKey)
  const targetTrack = nextTracks[spIdx];
  const groupKey = `${sp.id}|${targetTrack.sectorId}|${cat.label}`;
  let nextAlerts = [...prev.alerts];
  const existingIdx = nextAlerts.findIndex(
    (a) => a.groupKey === groupKey && a.state === 'open'
  );

  if (existingIdx >= 0) {
    const ex = nextAlerts[existingIdx];
    nextAlerts[existingIdx] = {
      ...ex,
      count: ex.count + 1,
      confidence: acousticEvent.confidence,
      timestamp: now,
    };
  } else {
    nextAlerts.unshift({
      id: `ALT-${1002 + nextTick}`,
      groupKey,
      speciesName: cat.severity === 'critical' ? `${cat.label} Near ${sp.name}` : sp.name,
      sectorId: targetTrack.sectorId,
      title: `${cat.label} (${targetTrack.sectorName})`,
      category: cat.label,
      severity: cat.severity,
      source: cat.severity === 'critical' ? 'Acoustic + Watchtower' : 'Bioacoustic + Camera',
      confidence: acousticEvent.confidence,
      timestamp: now,
      count: 1,
      state: 'open',
      simTag: SIM_TAG,
    });
    nextAlerts = nextAlerts.slice(0, 24);
  }

  // 4. Subtle hardware battery/signal drift
  const nextHardware = prev.hardwareNodes.map((n, i) => ({
    ...n,
    signal: Math.max(68, Math.min(99, Math.round(n.signal + (rand(200 + i) - 0.5) * 4))),
    battery: Math.max(45, Math.min(99, Number((n.battery - rand(220 + i) * 0.15).toFixed(1)))),
    heartbeat: now,
  }));

  return {
    tickCount: nextTick,
    tracks: nextTracks,
    alerts: nextAlerts,
    hardwareNodes: nextHardware,
    acousticEvent,
  };
}
