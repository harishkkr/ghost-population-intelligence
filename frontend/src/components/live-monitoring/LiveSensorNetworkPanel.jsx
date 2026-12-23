import React from 'react';
import { Thermometer, Droplets, CloudRain, Waves, Activity, Battery, WifiOff } from 'lucide-react';
import Card from '../ui/Card';

const SENSOR_FIELDS = [
  { id: 'temp', label: 'Temperature', value: 'NOT CONNECTED', mode: 'SIMULATION', icon: Thermometer },
  { id: 'hum', label: 'Humidity', value: 'NOT CONNECTED', mode: 'SIMULATION', icon: Droplets },
  { id: 'rain', label: 'Rainfall', value: 'NOT CONNECTED', mode: 'SIMULATION', icon: CloudRain },
  { id: 'soil', label: 'Soil Moisture', value: 'NOT CONNECTED', mode: 'SIMULATION', icon: Droplets },
  { id: 'water', label: 'Water Level', value: 'NOT CONNECTED', mode: 'SIMULATION', icon: Waves },
  { id: 'motion', label: 'Motion Detection', value: 'NOT CONNECTED', mode: 'SIMULATION', icon: Activity },
  { id: 'battery', label: 'Battery Level', value: 'NOT CONNECTED', mode: 'SIMULATION', icon: Battery },
  { id: 'conn', label: 'MQTT Connectivity', value: 'NOT CONNECTED', mode: 'MQTT READY', icon: WifiOff },
];

export default function LiveSensorNetworkPanel({ mqttStatus }) {
  return (
    <Card
      eyebrow="FUTURE MQTT TELEMETRY · SIMULATION / NOT CONNECTED"
      title="Environmental Sensor Network"
      className="gpi-cmd-panel"
    >
      <div className="gpi-cmd-notice" style={{ marginBottom: '0.85rem' }}>
        <WifiOff size={15} style={{ color: 'var(--accent-amber)', flexShrink: 0 }} />
        <span>
          <strong>Physical Environmental Sensors Not Connected:</strong>{' '}
          {mqttStatus?.note || 'No MQTT broker or field IoT gateway is connected. Placeholder slots below are prepared for future MQTT topic subscriptions.'}
        </span>
      </div>

      <div className="gpi-live-sensor-grid">
        {SENSOR_FIELDS.map((sf) => {
          const Icon = sf.icon;
          return (
            <div key={sf.id} className="gpi-hw-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Icon size={13} style={{ color: 'var(--accent-cyan)' }} />
                  {sf.label}
                </span>
                <span className="badge badge-amber">{sf.mode}</span>
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {sf.value}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
