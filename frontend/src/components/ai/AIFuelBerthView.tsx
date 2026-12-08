import React, { useEffect, useState } from 'react';
import { BrainCircuit, Fuel, Anchor, Leaf, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../../api/client';
import { AIPredictionResponse, VesselInfo } from '../../types/maritime';

interface AIFuelBerthViewProps {
  vessels: VesselInfo[];
}

export const AIFuelBerthView: React.FC<AIFuelBerthViewProps> = ({ vessels }) => {
  const [selectedVesselId, setSelectedVesselId] = useState<number>(vessels[0]?.id || 1);
  const [prediction, setPrediction] = useState<AIPredictionResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const runPrediction = async (vId: number) => {
    setLoading(true);
    try {
      const res = await apiFetch<AIPredictionResponse>(`/api/ai/predict?vessel_id=${vId}`);
      setPrediction(res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedVesselId) {
      runPrediction(selectedVesselId);
    }
  }, [selectedVesselId]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header & Vessel Selector */}
      <div className="glass-panel" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <BrainCircuit size={22} color="var(--turquoise)" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>
              AI Berth Availability &amp; Fuel Waste Optimizer
            </h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Just-In-Time (JIT) arrival speed optimization comparing Traditional vs. AI-Optimized operations.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <select
            className="input-field"
            style={{ width: 250 }}
            value={selectedVesselId}
            onChange={(e) => setSelectedVesselId(Number(e.target.value))}
          >
            {vessels.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name} ({v.route_code})
              </option>
            ))}
          </select>
          <span className="badge badge-forecast">FORECAST / AI MODEL</span>
        </div>
      </div>

      {loading || !prediction ? (
        <div className="glass-panel" style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
          Running GradientBoosting berth &amp; fuel simulation...
        </div>
      ) : (
        <>
          {/* Berth Conflict & Prediction Summary */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div className="glass-panel" style={{ padding: 18 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Anchor size={14} color="var(--sky-blue)" /> Available Berths ({prediction.destination_port})
              </div>
              <div className="font-display" style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>
                {prediction.berth_prediction.available_berths} / {prediction.berth_prediction.total_berths}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                Congestion: {prediction.berth_prediction.predicted_congestion_pct}%
              </div>
            </div>

            <div className="glass-panel" style={{ padding: 18 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Predicted Berth Wait</div>
              <div className="font-display" style={{ fontSize: 26, fontWeight: 700, marginTop: 6, color: prediction.berth_prediction.berth_conflict_detected ? '#f59e0b' : '#2fb3bf' }}>
                {prediction.berth_prediction.predicted_wait_hours} hrs
              </div>
              <div style={{ fontSize: 11, marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                {prediction.berth_prediction.berth_conflict_detected ? (
                  <><AlertTriangle size={12} color="#f59e0b" /> Berth Conflict Detected</>
                ) : (
                  <><CheckCircle2 size={12} color="#2fb3bf" /> Clear Entry Window</>
                )}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: 18 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Fuel size={14} color="#2fb3bf" /> Estimated Fuel Savings
              </div>
              <div className="font-display" style={{ fontSize: 26, fontWeight: 700, marginTop: 6, color: '#2fb3bf' }}>
                {prediction.savings.fuel_saved_tons} t ({prediction.savings.fuel_saved_pct}%)
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                Est. \${prediction.savings.estimated_cost_saved_usd.toLocaleString()} bunker savings
              </div>
            </div>

            <div className="glass-panel" style={{ padding: 18 }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Leaf size={14} color="#2fb3bf" /> CO₂ Reduction Potential
              </div>
              <div className="font-display" style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>
                {prediction.savings.co2_saved_tons} t CO₂
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 4 }}>
                Model Confidence: {prediction.confidence_pct}%
              </div>
            </div>
          </div>

          {/* Scenario A vs Scenario B Comparison */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
            {[prediction.scenario_a_traditional, prediction.scenario_b_optimized].map((sc, idx) => {
              const isOpt = idx === 1;
              return (
                <div
                  key={sc.label}
                  className="glass-panel"
                  style={{
                    padding: 20,
                    border: isOpt ? '1px solid var(--turquoise)' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <h3 className="font-display" style={{ fontSize: 16 }}>{sc.label}</h3>
                    <span className={isOpt ? 'badge badge-live' : 'badge badge-warning'}>
                      {isOpt ? 'RECOMMENDED JIT' : 'BASELINE'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-elevated)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Sailing Speed</div>
                      <div className="font-mono" style={{ fontWeight: 700, fontSize: 16 }}>{sc.speed_knots} kn</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-elevated)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Anchorage Wait</div>
                      <div className="font-mono" style={{ fontWeight: 700, fontSize: 16 }}>{sc.wait_hours} hrs</div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-elevated)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Fuel</div>
                      <div className="font-mono" style={{ fontWeight: 700, fontSize: 16 }}>{sc.total_fuel_tons} t</div>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                        Wait burn: {sc.waiting_fuel_tons} t
                      </div>
                    </div>
                    <div style={{ padding: 10, borderRadius: 8, background: 'var(--bg-elevated)' }}>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>CO₂ Emissions</div>
                      <div className="font-mono" style={{ fontWeight: 700, fontSize: 16 }}>{sc.co2_emissions_tons} t</div>
                    </div>
                  </div>

                  <div style={{ marginTop: 12, fontSize: 11, color: 'var(--text-muted)' }}>
                    Predicted Arrival: {new Date(sc.arrival_utc).toUTCString()}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Influencing Factors & Transparency Note */}
          <div className="glass-panel" style={{ padding: 18 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              Key Factors Influencing Prediction ({prediction.model_name})
            </div>
            <ul style={{ paddingLeft: 18, fontSize: 12, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {prediction.influencing_factors.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
            <div style={{ marginTop: 12, fontSize: 11, color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
              Note: {prediction.assumptions} Predictions are estimates, not guaranteed operational outcomes.
            </div>
          </div>
        </>
      )}
    </div>
  );
};
