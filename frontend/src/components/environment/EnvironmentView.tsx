import React from 'react';
import { Waves, Wind, Thermometer, Eye, Compass, Clock, Radio } from 'lucide-react';
import { EnvironmentPayload } from '../../types/maritime';

interface EnvironmentViewProps {
  environment: EnvironmentPayload;
}

export const EnvironmentView: React.FC<EnvironmentViewProps> = ({ environment }) => {
  const portList = Object.values(environment.ports || {});

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <h2 className="font-display" style={{ fontSize: 18, marginBottom: 4 }}>
            Environmental &amp; Marine Intelligence
          </h2>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Radio size={13} color="var(--turquoise)" /> Provider: <strong>{environment.provider}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Clock size={13} /> Last Updated: {new Date(environment.last_updated).toLocaleTimeString()}
            </span>
          </div>
        </div>
        {environment.is_demo ? (
          <span className="badge badge-warning">DEMO MODE — Offline / Fallback Telemetry</span>
        ) : (
          <span className="badge badge-turquoise">LIVE MARINE API CONNECTED</span>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        {portList.map((p) => (
          <div key={p.port_code} className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div className="font-display" style={{ fontSize: 16, fontWeight: 600 }}>{p.port_name}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.condition}</div>
              </div>
              <span className="badge badge-sky font-mono">{p.port_code}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Waves size={12} color="var(--turquoise)" /> Wave Height
                </div>
                <div className="font-mono" style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
                  {p.wave_height_m} m
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Period {p.wave_period_s}s</div>
              </div>

              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Wind size={12} color="var(--sky-blue)" /> Wind
                </div>
                <div className="font-mono" style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
                  {p.wind_speed_kn} kn
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Dir {p.wind_direction_deg}°</div>
              </div>

              <div style={{ padding: 10, borderRadius: 10, background: 'var(--bg-elevated)' }}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Thermometer size={12} color="var(--lavender)" /> Sea Temp
                </div>
                <div className="font-mono" style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
                  {p.sea_temp_c}°C
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Tide +{p.tide_level_m}m</div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Eye size={13} /> Visibility: {p.visibility_km} km
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Compass size={13} /> Tide Level: {p.tide_level_m} m
              </span>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>24-Hour Marine Forecast</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                {p.forecast_24h.map((f) => (
                  <div
                    key={f.hour}
                    style={{
                      textAlign: 'center',
                      padding: '6px 4px',
                      borderRadius: 8,
                      border: '1px solid var(--border-subtle)',
                      fontSize: 11,
                    }}
                  >
                    <div style={{ color: 'var(--text-muted)', fontSize: 10 }}>{f.hour}</div>
                    <div className="font-mono" style={{ fontWeight: 600, color: 'var(--turquoise)' }}>{f.wave_m}m</div>
                    <div style={{ fontSize: 10 }}>{f.wind_kn}kn</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
