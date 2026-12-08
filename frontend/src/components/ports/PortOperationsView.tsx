import React, { useState } from 'react';
import { Anchor, Box, Ship, CheckCircle2, Clock } from 'lucide-react';
import { ContainerItem, PortEnvironment, PortInfo, VesselInfo } from '../../types/maritime';
import { OceanScene } from '../ocean/OceanScene';

interface PortOperationsViewProps {
  ports: PortInfo[];
  vessels: VesselInfo[];
  containers: ContainerItem[];
  environmentPorts: Record<string, PortEnvironment>;
  isDark: boolean;
}

export const PortOperationsView: React.FC<PortOperationsViewProps> = ({
  ports,
  vessels,
  containers,
  environmentPorts,
  isDark,
}) => {
  const [selectedCode, setSelectedCode] = useState<string>(ports[0]?.code || 'INMAA');
  const [selectedVessel, setSelectedVessel] = useState<VesselInfo | null>(vessels[0] || null);

  const activePort = ports.find((p) => p.code === selectedCode) || ports[0];
  const portEnv = environmentPorts[selectedCode] || Object.values(environmentPorts)[0];
  const availableBerths = activePort ? Math.max(0, activePort.berths_total - activePort.berths_occupied) : 0;

  const portVessels = vessels.filter(
    (v) =>
      v.origin_port.includes(selectedCode) ||
      v.destination_port.includes(selectedCode) ||
      v.origin_port.includes(activePort?.name || '') ||
      v.destination_port.includes(activePort?.name || '')
  );

  const portContainers = containers.filter(
    (c) => c.departure_port.includes(selectedCode) || c.arrival_port.includes(selectedCode)
  );

  const loadingCount = portContainers.filter((c) => c.status === 'Loading').length;
  const unloadingCount = portContainers.filter((c) => c.status === 'Unloading').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Port Selection Header */}
      <div className="glass-panel" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Anchor size={22} color="#32C5C7" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>
              Port Operations — {activePort?.name} ({activePort?.code})
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {activePort?.country} · Coordinates {activePort?.lat.toFixed(4)}°, {activePort?.lon.toFixed(4)}°
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {ports.slice(0, 4).map((p) => (
            <button
              key={p.code}
              onClick={() => setSelectedCode(p.code)}
              className="btn-secondary"
              style={{
                borderColor: selectedCode === p.code ? '#32C5C7' : undefined,
                background: selectedCode === p.code ? 'rgba(50, 197, 199, 0.20)' : undefined,
                color: selectedCode === p.code ? '#32C5C7' : '#F4F8FC',
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Port KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        <div className="glass-panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Available Berths</div>
          <div className="font-display" style={{ fontSize: 26, fontWeight: 700, color: '#32C5C7', marginTop: 6 }}>
            {availableBerths} / {activePort?.berths_total}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Occupied: {activePort?.berths_occupied} berths
          </div>
        </div>

        <div className="glass-panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Container Loading / Unloading</div>
          <div className="font-display" style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>
            {loadingCount} Load · {unloadingCount} Unload
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            {portContainers.length} active manifests at port
          </div>
        </div>

        <div className="glass-panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Vessel Queue &amp; Wait</div>
          <div className="font-display" style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>
            {portVessels.length} Vessels
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Avg Wait: {activePort?.avg_wait_hours} hrs
          </div>
        </div>

        <div className="glass-panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Terminal Efficiency</div>
          <div className="font-display" style={{ fontSize: 26, fontWeight: 700, color: '#32C5C7', marginTop: 6 }}>
            {activePort?.efficiency_pct}%
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Status: {activePort?.status}
          </div>
        </div>
      </div>

      {/* 3D Port Digital Twin + Queue */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16 }}>
        <div className="glass-panel" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="font-display" style={{ fontSize: 15 }}>3D Harbour &amp; Berth Environment ({activePort?.code})</h3>
            <span className="badge badge-sim">ILLUSTRATIVE DIGITAL TWIN</span>
          </div>
          <div style={{ height: 370 }}>
            <OceanScene
              vessels={portVessels.length > 0 ? portVessels : vessels}
              selectedVesselId={selectedVessel?.id ?? null}
              onSelectVessel={setSelectedVessel}
              waveHeight={portEnv?.wave_height_m ?? 1.3}
              windSpeed={portEnv?.wind_speed_kn ?? 13}
              windDirectionDeg={portEnv?.wind_direction_deg ?? 70}
              portCode={selectedCode}
              cameraMode="Port Overview"
              isDark={isDark}
            />
          </div>
        </div>

        <div className="glass-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 className="font-display" style={{ fontSize: 15, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Ship size={16} color="#32C5C7" /> Vessel Queue &amp; Container Lifecycle
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {portVessels.map((v) => (
              <div
                key={v.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 12,
                }}
              >
                <div>
                  <strong>{v.name}</strong>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    {v.origin_port} → {v.destination_port}
                  </div>
                </div>
                <span className="badge badge-live">{v.progress_pct.toFixed(0)}%</span>
              </div>
            ))}
          </div>

          <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Box size={14} color="#32C5C7" /> Port Container Activity
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {portContainers.map((c) => (
                <div
                  key={c.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12,
                  }}
                >
                  <div>
                    <span className="font-mono" style={{ color: '#32C5C7', fontWeight: 600 }}>{c.container_id}</span> · {c.cargo_category}
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', display: 'flex', gap: 8, marginTop: 2 }}>
                      <span>Stage {c.lifecycle_stage}/10</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Clock size={10} /> Wait {c.waiting_hours}h
                      </span>
                    </div>
                  </div>
                  <span className="badge badge-forecast">
                    <CheckCircle2 size={11} /> {c.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
