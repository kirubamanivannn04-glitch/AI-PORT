import React from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  Radar,
  Settings as SettingsIcon,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import { AlertItem, EnvironmentPayload, PortInfo, VesselInfo } from '../../types/maritime';

/* 1. CONGESTION INTELLIGENCE */
export const CongestionView: React.FC<{ ports: PortInfo[]; vessels: VesselInfo[] }> = ({ ports, vessels }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Activity size={22} color="#f97316" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>Port Congestion Intelligence</h2>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Live berth occupancy, inbound vessel pressure, and turnaround wait-time monitoring.
            </p>
          </div>
        </div>
        <span className="badge badge-live">LIVE BERTH TELEMETRY</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        {ports.map((p) => {
          const util = Math.round((p.berths_occupied / Math.max(1, p.berths_total)) * 100);
          const inbound = vessels.filter((v) => v.destination_port.includes(p.code)).length;
          const level = util >= 85 ? 'High Congestion' : util >= 70 ? 'Moderate' : 'Smooth Flow';
          const barColor = util >= 85 ? '#ef4444' : util >= 70 ? '#f97316' : '#14b8a6';
          return (
            <div key={p.code} className="glass-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>{p.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.country} · {p.code}</div>
                </div>
                <span className={util >= 85 ? 'badge badge-danger' : util >= 70 ? 'badge badge-warning' : 'badge badge-live'}>
                  {level}
                </span>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                  <span>Berth Occupancy ({p.berths_occupied}/{p.berths_total})</span>
                  <strong className="font-mono">{util}%</strong>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: 'rgba(248, 250, 252, 0.14)', overflow: 'hidden' }}>
                  <div style={{ width: `${util}%`, height: '100%', background: barColor }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, fontSize: 12 }}>
                <div style={{ padding: 8, borderRadius: 8, background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Avg Wait</div>
                  <strong className="font-mono">{p.avg_wait_hours}h</strong>
                </div>
                <div style={{ padding: 8, borderRadius: 8, background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Inbound</div>
                  <strong className="font-mono">{inbound} ships</strong>
                </div>
                <div style={{ padding: 8, borderRadius: 8, background: 'var(--bg-elevated)' }}>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Efficiency</div>
                  <strong className="font-mono">{p.efficiency_pct}%</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 2. TRAFFIC CONFLICT AWARENESS */
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const TrafficConflictView: React.FC<{ vessels: VesselInfo[] }> = ({ vessels }) => {
  const pairs: Array<{ a: VesselInfo; b: VesselInfo; distKm: number; risk: 'CLEAR' | 'ADVISORY' | 'CONFLICT' }> = [];
  for (let i = 0; i < vessels.length; i++) {
    for (let j = i + 1; j < vessels.length; j++) {
      const distKm = Math.round(haversineKm(vessels[i].lat, vessels[i].lon, vessels[j].lat, vessels[j].lon));
      const risk = distKm < 120 ? 'CONFLICT' : distKm < 450 ? 'ADVISORY' : 'CLEAR';
      pairs.push({ a: vessels[i], b: vessels[j], distKm, risk });
    }
  }
  pairs.sort((x, y) => x.distKm - y.distKm);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Radar size={22} color="#14b8a6" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>Traffic Conflict &amp; CPA Awareness</h2>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Real-time inter-vessel geographic separation (km) and sea-lane conflict monitoring across {vessels.length} active vessels.
            </p>
          </div>
        </div>
        <span className="badge badge-live">LIVE PROXIMITY RADAR</span>
      </div>

      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)', fontSize: 11, textTransform: 'uppercase' }}>
              <th style={{ padding: '12px 16px' }}>Vessel A</th>
              <th style={{ padding: '12px 16px' }}>Vessel B</th>
              <th style={{ padding: '12px 16px' }}>Separation (km)</th>
              <th style={{ padding: '12px 16px' }}>Speed Diff</th>
              <th style={{ padding: '12px 16px' }}>Lane Status</th>
            </tr>
          </thead>
          <tbody>
            {pairs.slice(0, 10).map((p, idx) => (
              <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <td style={{ padding: '12px 16px', fontWeight: 600 }}>{p.a.name}</td>
                <td style={{ padding: '12px 16px', fontWeight: 600 }}>{p.b.name}</td>
                <td className="font-mono" style={{ padding: '12px 16px', color: '#f97316', fontWeight: 700 }}>
                  {p.distKm.toLocaleString()} km
                </td>
                <td className="font-mono" style={{ padding: '12px 16px' }}>
                  {Math.abs(p.a.speed_knots - p.b.speed_knots).toFixed(1)} kn
                </td>
                <td style={{ padding: '12px 16px' }}>
                  <span className={p.risk === 'CONFLICT' ? 'badge badge-danger' : p.risk === 'ADVISORY' ? 'badge badge-warning' : 'badge badge-live'}>
                    {p.risk}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* 3. OPERATIONAL RESTRICTIONS */
export const RestrictionsView: React.FC<{ environment: EnvironmentPayload }> = ({ environment }) => {
  const ports = Object.values(environment.ports || {});
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldAlert size={22} color="#f97316" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>Operational Restrictions &amp; Safety Limits</h2>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              Automated crane, pilotage, and channel restrictions evaluated live from {environment.provider}.
            </p>
          </div>
        </div>
        <span className={environment.is_demo ? 'badge badge-warning' : 'badge badge-live'}>
          {environment.is_demo ? 'DEMO THRESHOLDS' : 'LIVE TELEMETRY'}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        {ports.map((p) => {
          const craneSafe = p.wind_speed_kn < 28;
          const swellSafe = p.wave_height_m < 2.5;
          const visSafe = p.visibility_km >= 4.0;
          return (
            <div key={p.port_code} className="glass-panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong className="font-display" style={{ fontSize: 16 }}>{p.port_name}</strong>
                <span className="badge badge-forecast font-mono">{p.port_code}</span>
              </div>

              {[
                { label: 'STS Gantry Crane Ops (< 28 kn wind)', val: `${p.wind_speed_kn} kn`, ok: craneSafe },
                { label: 'Harbour Channel Entry (< 2.5 m swell)', val: `${p.wave_height_m} m`, ok: swellSafe },
                { label: 'Pilotage Visibility (>= 4.0 km)', val: `${p.visibility_km} km`, ok: visSafe },
              ].map((rule) => (
                <div
                  key={rule.label}
                  style={{
                    padding: '9px 12px',
                    borderRadius: 9,
                    background: 'var(--bg-elevated)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12,
                  }}
                >
                  <div>
                    <div>{rule.label}</div>
                    <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>Current: {rule.val}</div>
                  </div>
                  <span className={rule.ok ? 'badge badge-live' : 'badge badge-danger'}>
                    {rule.ok ? 'CLEARED' : 'RESTRICTED'}
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* 4. REPORTS & ALERTS */
export const ReportsAlertsView: React.FC<{
  notifications: AlertItem[];
  onAck: (id: number) => void;
  vessels: VesselInfo[];
  ports: PortInfo[];
}> = ({ notifications, onAck, vessels, ports }) => {
  const exportCsv = () => {
    const header = 'Vessel,IMO,Type,Lat,Lon,SpeedKnots,ProgressPct,Source\n';
    const rows = vessels
      .map((v) => `"${v.name}","${v.imo}","${v.vessel_type}",${v.lat},${v.lon},${v.speed_knots},${v.progress_pct},"${v.source_label}"`)
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'port-pulse-live-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Bell size={22} color="#f97316" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>Reports &amp; Live Maritime Alerts</h2>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {notifications.filter((n) => !n.acknowledged).length} unread advisories · {ports.length} ports · {vessels.length} vessels
            </p>
          </div>
        </div>
        <button onClick={exportCsv} className="btn-primary">
          <Download size={15} /> Download Live CSV Report
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {notifications.map((n) => (
          <div
            key={n.id}
            className="glass-panel"
            style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, opacity: n.acknowledged ? 0.65 : 1 }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span className={n.severity === 'critical' ? 'badge badge-danger' : n.severity === 'warning' ? 'badge badge-warning' : 'badge badge-live'}>
                  {n.severity.toUpperCase()} · {n.category}
                </span>
                {n.created_at && (
                  <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                    {new Date(n.created_at).toLocaleString()}
                  </span>
                )}
              </div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{n.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>{n.message}</div>
            </div>
            {!n.acknowledged ? (
              <button onClick={() => onAck(n.id)} className="btn-secondary" style={{ flexShrink: 0 }}>
                <CheckCircle2 size={14} /> Acknowledge
              </button>
            ) : (
              <span className="badge badge-sim">ACKNOWLEDGED</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

/* 5. SETTINGS */
export const SettingsView: React.FC<{
  wsConnected: boolean;
  distanceUnit: 'km' | 'nm';
  onChangeUnit: (u: 'km' | 'nm') => void;
}> = ({ wsConnected, distanceUnit, onChangeUnit }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
        <SettingsIcon size={22} color="#14b8a6" />
        <div>
          <h2 className="font-display" style={{ fontSize: 18 }}>Platform Settings &amp; Telemetry Preferences</h2>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            Configure distance units, live WebSocket stream diagnostics, and display preferences.
          </p>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 560 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sliders size={16} color="#f97316" />
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Distance Display Unit</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>Used in Vessel Movement &amp; Route cards</div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {(['km', 'nm'] as const).map((u) => (
              <button
                key={u}
                onClick={() => onChangeUnit(u)}
                className="btn-secondary"
                style={{
                  borderColor: distanceUnit === u ? '#f97316' : undefined,
                  color: distanceUnit === u ? '#f97316' : undefined,
                }}
              >
                {u.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} color="#14b8a6" />
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Real-Time WebSocket Stream</div>
              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>1.5-second live vessel &amp; ocean tick</div>
            </div>
          </div>
          <span className={wsConnected ? 'badge badge-live' : 'badge badge-warning'}>
            {wsConnected ? 'CONNECTED' : 'RECONNECTING'}
          </span>
        </div>
      </div>
    </div>
  );
};
