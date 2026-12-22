import React, { useEffect, useState } from 'react';
import { useEcologicalData } from '../context/EcologicalDataContext';
import CommandTopBar from '../components/command-center/CommandTopBar';
import ReserveRadarPanel from '../components/command-center/ReserveRadarPanel';
import AlertManagementPanel from '../components/command-center/AlertManagementPanel';
import BioacousticSpectrumPanel from '../components/command-center/BioacousticSpectrumPanel';
import ConfidenceFusionPanel from '../components/command-center/ConfidenceFusionPanel';
import HumanActionCenter from '../components/command-center/HumanActionCenter';
import SensorNetworkHealthPanel from '../components/command-center/SensorNetworkHealthPanel';
import BiodiversityAnalyticsPanel from '../components/command-center/BiodiversityAnalyticsPanel';
import VerifiedSurveyAuditPanel from '../components/command-center/VerifiedSurveyAuditPanel';
import { ErrorState, LoadingState } from '../components/ui/StateBanner';
import {
  createInitialSimulationState,
  stepSimulationState,
} from '../services/SimulationEngine';
import { createAuthoritySocket } from '../services/authoritySocket';

export default function CommandCenterPage() {
  const {
    overview,
    rankingData,
    regionFilter,
    setRegionFilter,
    loadingOverview,
    apiError,
    reducedMotion,
  } = useEcologicalData();

  const [simState, setSimState] = useState(() => createInitialSimulationState());
  const [simRunning, setSimRunning] = useState(true);
  const [selectedTrackId, setSelectedTrackId] = useState('TRK-asian-elephant');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState('asian-elephant');
  const [selectedAlertId, setSelectedAlertId] = useState('ALT-1001');
  const [auditLog, setAuditLog] = useState([]);
  const [muted, setMuted] = useState(true);
  const [userInteracted, setUserInteracted] = useState(false);
  const [wsStatus, setWsStatus] = useState({ status: 'unavailable', detail: '' });

  // Probe optional ws://localhost:8000/ws/authority cleanly on mount
  useEffect(() => {
    const socket = createAuthoritySocket({
      onStatusChange: (st) => setWsStatus(st),
    });
    socket.connect();
    return () => socket.disconnect();
  }, []);

  // Controlled local simulation tick
  useEffect(() => {
    if (!simRunning) return undefined;
    const id = setInterval(() => {
      setSimState((prev) => stepSimulationState(prev));
    }, 3500);
    return () => clearInterval(id);
  }, [simRunning]);

  const markInteracted = () => {
    if (!userInteracted) setUserInteracted(true);
  };

  const handleUpdateAlertState = (alertId, nextState) => {
    markInteracted();
    setSimState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) =>
        a.id === alertId ? { ...a, state: nextState } : a
      ),
    }));
  };

  const handleExecuteAction = (action, targetAlert) => {
    markInteracted();
    const now = new Date().toISOString();
    if (action.alertState && targetAlert) {
      handleUpdateAlertState(targetAlert.id, action.alertState);
    }
    setAuditLog((prev) => [
      {
        id: `ACT-${Date.now()}`,
        operator: 'DEMO OPERATOR',
        actionLabel: action.label,
        target: targetAlert ? `${targetAlert.id} (${targetAlert.sectorId})` : 'Reserve-Wide',
        timestamp: now,
        status: 'EXECUTED (LOCAL DEMO)',
      },
      ...prev,
    ]);
  };

  const handleResetSim = () => {
    markInteracted();
    setSimState(createInitialSimulationState());
    setAuditLog([]);
    setSelectedTrackId('TRK-asian-elephant');
    setSelectedAlertId('ALT-1001');
  };

  const statusBreakdown = overview?.status_breakdown ?? {};
  const fitSummary = overview?.fit_summary ?? {};
  const waveSummary = overview?.wave_summary ?? [];
  const warnings = overview?.warnings ?? [];
  const regionSummary = rankingData?.region_summary ?? [];

  const activeTrack =
    simState.tracks.find((t) => t.id === selectedTrackId) ?? simState.tracks[0];
  const selectedAlert =
    simState.alerts.find((a) => a.id === selectedAlertId) ?? simState.alerts[0] ?? null;
  const activeAlertCount = simState.alerts.filter(
    (a) => a.state === 'open' || a.state === 'acknowledged'
  ).length;

  return (
    <main className="gpi-cmd-page ui-interactive" onClick={markInteracted}>
      {/* A. Command Header + Compact KPI Strip */}
      <CommandTopBar
        regionFilter={regionFilter}
        onRegionChange={setRegionFilter}
        totalSites={rankingData?.sites?.length ?? 120}
        ghostCount={statusBreakdown.ghost_candidate_low_detectability ?? 184}
        possibleLossCount={statusBreakdown.possible_local_loss_high_p ?? 128}
        activeAlertCount={activeAlertCount}
        sensorGroupCount={simState.hardwareNodes.length}
        simRunning={simRunning}
        onToggleSim={() => {
          markInteracted();
          setSimRunning((r) => !r);
        }}
        onResetSim={handleResetSim}
        wsStatus={wsStatus}
      />

      {apiError && (
        <div>
          <ErrorState message={apiError} />
        </div>
      )}

      {loadingOverview && !apiError ? (
        <LoadingState message="Synchronizing Command Center telemetry..." />
      ) : (
        <>
          {/* B & C. Hero Section: 2/3 Large 600px+ Tactical Radar Map + 1/3 Right Intelligence Feed */}
          <section className="gpi-cmd-hero-grid" aria-label="Tactical Reserve Map and Intelligence Feed">
            <ReserveRadarPanel
              tracks={simState.tracks}
              selectedTrackId={selectedTrackId}
              onSelectTrack={(tr) => {
                setSelectedTrackId(tr.id);
                setSelectedSpeciesId(tr.speciesId);
              }}
              regionFilter={regionFilter}
              reducedMotion={reducedMotion}
            />

            <AlertManagementPanel
              alerts={simState.alerts}
              tracks={simState.tracks}
              selectedAlertId={selectedAlertId}
              onSelectAlert={(a) => setSelectedAlertId(a.id)}
              onSelectTrack={(tr) => {
                setSelectedTrackId(tr.id);
                setSelectedSpeciesId(tr.speciesId);
              }}
              onUpdateAlertState={handleUpdateAlertState}
              muted={muted}
              onToggleMute={() => {
                markInteracted();
                setMuted((m) => !m);
              }}
              userInteracted={userInteracted}
            />
          </section>

          {/* D. Secondary Operational Panels: Bioacoustic + Confidence Fusion + Human Response */}
          <section className="gpi-cmd-ops-grid" aria-label="Multi-Sensor Intelligence and Operator Actions">
            <BioacousticSpectrumPanel
              acousticEvent={simState.acousticEvent}
              selectedSpeciesId={selectedSpeciesId}
              onSelectSpecies={setSelectedSpeciesId}
              muted={muted}
              reducedMotion={reducedMotion}
            />

            <ConfidenceFusionPanel
              activeTrack={activeTrack}
              verifiedMeanPsi={fitSummary.mean_psi_posterior}
              verifiedMeanP={fitSummary.mean_survey_p_observed}
            />

            <HumanActionCenter
              selectedAlert={selectedAlert}
              auditLog={auditLog}
              onExecuteAction={handleExecuteAction}
            />
          </section>

          {/* E. Sensor Network Section (Simulated Hardware) */}
          <section aria-label="Simulated Sensor Network Hardware">
            <SensorNetworkHealthPanel hardwareNodes={simState.hardwareNodes} />
          </section>

          {/* F. Ecological Intelligence & Scientific Audit (Verified Backend Data) */}
          <section className="gpi-cmd-science-section" aria-label="Ecological Intelligence and Scientific Audit">
            <div className="gpi-section-divider">
              <span className="kpi-label" style={{ color: 'var(--accent-emerald)', margin: 0 }}>
                ECOLOGICAL INTELLIGENCE & SCIENTIFIC AUDIT · VERIFIED BACKEND DATA
              </span>
            </div>

            <div className="gpi-cmd-science-grid">
              <BiodiversityAnalyticsPanel
                waveSummary={waveSummary}
                statusBreakdown={statusBreakdown}
                regionSummary={regionSummary}
                regionFilter={regionFilter}
              />

              <VerifiedSurveyAuditPanel waveSummary={waveSummary} warnings={warnings} />
            </div>
          </section>
        </>
      )}
    </main>
  );
}
