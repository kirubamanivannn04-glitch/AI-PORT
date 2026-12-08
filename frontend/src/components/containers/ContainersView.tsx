import React, { useState } from 'react';
import { Package, Search, Clock, Ship, MapPin } from 'lucide-react';
import { ContainerItem } from '../../types/maritime';

interface ContainersViewProps {
  containers: ContainerItem[];
}

const LIFECYCLE_STAGES = [
  '1. Port Arrival',
  '2. Terminal Entry',
  '3. Load Queue',
  '4. Vessel Loaded',
  '5. Dept Clearance',
  '6. Ocean Voyage',
  '7. Dest Approach',
  '8. Berth Wait',
  '9. Unloaded',
  '10. Delivered',
];

export const ContainersView: React.FC<ContainersViewProps> = ({ containers }) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedContainer, setSelectedContainer] = useState<ContainerItem | null>(containers[0] || null);

  const filtered = containers.filter((c) => {
    const matchesQuery =
      c.container_id.toLowerCase().includes(query.toLowerCase()) ||
      c.cargo_category.toLowerCase().includes(query.toLowerCase()) ||
      c.vessel_name.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  const activeItem = selectedContainer || filtered[0] || null;

  const statusBadgeClass = (status: string) => {
    if (status === 'In Transit' || status === 'Cleared') return 'badge badge-live';
    if (status === 'Loading' || status === 'Unloading') return 'badge badge-forecast';
    if (status === 'Port Storage') return 'badge badge-warning';
    return 'badge badge-sim';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Package size={20} color="var(--turquoise)" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>Container &amp; 10-Stage Cargo Lifecycle</h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Click any container to inspect its end-to-end 10-stage port-to-port logistics progression.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', minWidth: 230 }}>
            <Search size={14} style={{ position: 'absolute', left: 11, top: 12, color: 'var(--text-muted)' }} />
            <input
              className="input-field"
              style={{ paddingLeft: 32 }}
              placeholder="Search ID, cargo, vessel..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="input-field"
            style={{ width: 160 }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="In Transit">In Transit</option>
            <option value="Loading">Loading</option>
            <option value="Unloading">Unloading</option>
            <option value="Port Storage">Port Storage</option>
            <option value="Cleared">Cleared</option>
          </select>
        </div>
      </div>

      {/* 10-Stage Visual Lifecycle Stepper */}
      {activeItem && (
        <div className="glass-panel" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
            <div>
              <span className="font-mono" style={{ fontWeight: 700, color: '#2fb3bf', fontSize: 15 }}>
                {activeItem.container_id}
              </span>{' '}
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                · {activeItem.container_type} · {activeItem.cargo_category}
              </span>
            </div>
            <span className="badge badge-sim">SIMULATED LOGISTICS RECORD</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 8 }}>
            {LIFECYCLE_STAGES.map((stage, idx) => {
              const stepNum = idx + 1;
              const isDone = stepNum < activeItem.lifecycle_stage;
              const isCurrent = stepNum === activeItem.lifecycle_stage;
              return (
                <div
                  key={stage}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 8,
                    fontSize: 11,
                    fontWeight: isCurrent ? 700 : 500,
                    border: isCurrent
                      ? '1px solid var(--turquoise)'
                      : '1px solid var(--border-subtle)',
                    background: isCurrent
                      ? 'rgba(28, 139, 150, 0.22)'
                      : isDone
                      ? 'rgba(94, 163, 203, 0.12)'
                      : 'transparent',
                    color: isCurrent || isDone ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  {stage}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="glass-panel" style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-subtle)', textAlign: 'left', color: 'var(--text-muted)', fontSize: 11, textTransform: 'uppercase' }}>
              <th style={{ padding: '14px 16px' }}>Container ID</th>
              <th style={{ padding: '14px 16px' }}>Type / Qty</th>
              <th style={{ padding: '14px 16px' }}>Cargo Category</th>
              <th style={{ padding: '14px 16px' }}>Status</th>
              <th style={{ padding: '14px 16px' }}>Departure → Arrival</th>
              <th style={{ padding: '14px 16px' }}>Storage &amp; Wait</th>
              <th style={{ padding: '14px 16px' }}>Vessel &amp; ETA</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c) => (
              <tr
                key={c.id}
                onClick={() => setSelectedContainer(c)}
                style={{
                  borderBottom: '1px solid var(--border-subtle)',
                  cursor: 'pointer',
                  background: activeItem?.id === c.id ? 'var(--bg-elevated)' : 'transparent',
                }}
              >
                <td className="font-mono" style={{ padding: '14px 16px', fontWeight: 600, color: '#2fb3bf' }}>
                  {c.container_id}
                </td>
                <td style={{ padding: '14px 16px' }}>
                  <div style={{ fontWeight: 600 }}>{c.container_type}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.quantity} TEU · {c.weight_tons.toFixed(1)} t</div>
                </td>
                <td style={{ padding: '14px 16px' }}>{c.cargo_category}</td>
                <td style={{ padding: '14px 16px' }}>
                  <span className={statusBadgeClass(c.status)}>{c.status}</span>
                </td>
                <td style={{ padding: '14px 16px', fontSize: 12 }}>
                  <div>{c.departure_port}</div>
                  <div style={{ color: 'var(--text-muted)' }}>→ {c.arrival_port}</div>
                </td>
                <td style={{ padding: '14px 16px', fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <MapPin size={12} color="var(--sky-blue)" /> {c.storage_zone}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--text-muted)', marginTop: 2 }}>
                    <Clock size={12} /> Wait: {c.waiting_hours}h
                  </div>
                </td>
                <td style={{ padding: '14px 16px', fontSize: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 500 }}>
                    <Ship size={13} color="var(--turquoise)" /> {c.vessel_name}
                  </div>
                  <div className="font-mono" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                    ETA: {new Date(c.eta_utc).toLocaleString()}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
