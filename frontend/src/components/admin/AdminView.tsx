import React, { useEffect, useState } from 'react';
import { ShieldCheck, Users, Anchor, BellPlus, BarChart3, Trash2 } from 'lucide-react';
import { apiFetch } from '../../api/client';
import { ContainerItem, PortInfo, User, VesselInfo } from '../../types/maritime';

interface AdminViewProps {
  ports: PortInfo[];
  vessels: VesselInfo[];
  containers: ContainerItem[];
  onRefresh: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ ports, vessels, containers, onRefresh }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [alertTitle, setAlertTitle] = useState('');
  const [alertMessage, setAlertMessage] = useState('');
  const [alertSeverity, setAlertSeverity] = useState<'info' | 'warning' | 'critical'>('info');
  const [newPortCode, setNewPortCode] = useState('');
  const [newPortName, setNewPortName] = useState('');
  const [newPortCountry, setNewPortCountry] = useState('');
  const [newPortLat, setNewPortLat] = useState('1.29');
  const [newPortLon, setNewPortLon] = useState('103.85');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadAdminData = async () => {
    try {
      const [u, a] = await Promise.all([
        apiFetch<User[]>('/api/admin/users'),
        apiFetch<any>('/api/admin/analytics'),
      ]);
      setUsers(u);
      setAnalytics(a);
    } catch {
      // handled silently if non-admin
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleRoleChange = async (userId: number, role: string, isActive: boolean) => {
    await apiFetch(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role, is_active: isActive }),
    });
    setStatusMsg('User role updated');
    loadAdminData();
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({
        severity: alertSeverity,
        category: 'Admin Dispatch',
        title: alertTitle,
        message: alertMessage,
      }),
    });
    setAlertTitle('');
    setAlertMessage('');
    setStatusMsg('Broadcast notification published');
    onRefresh();
  };

  const handleCreatePort = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/ports', {
      method: 'POST',
      body: JSON.stringify({
        code: newPortCode,
        name: newPortName,
        country: newPortCountry,
        lat: parseFloat(newPortLat),
        lon: parseFloat(newPortLon),
      }),
    });
    setNewPortCode('');
    setNewPortName('');
    setNewPortCountry('');
    setStatusMsg('Port added to digital twin');
    onRefresh();
    loadAdminData();
  };

  const handleDeletePort = async (portId: number) => {
    await apiFetch(`/api/admin/ports/${portId}`, { method: 'DELETE' });
    setStatusMsg('Port removed');
    onRefresh();
    loadAdminData();
  };

  const handleContainerStatus = async (recordId: number, status: string) => {
    await apiFetch(`/api/admin/containers/${recordId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setStatusMsg('Container status updated');
    onRefresh();
  };

  const handleExportReport = async () => {
    const data = await apiFetch<any>('/api/admin/reports/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'port-pulse-operational-report.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Operational report exported');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="glass-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ShieldCheck size={22} color="var(--turquoise)" />
          <div>
            <h2 className="font-display" style={{ fontSize: 18 }}>Harbour Master Admin Control</h2>
            <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Manage users, ports, vessels, container states, analytics, and operational broadcasts.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {statusMsg && <span className="badge badge-live">{statusMsg}</span>}
          <button type="button" onClick={handleExportReport} className="btn-secondary">
            Export Report (JSON)
          </button>
        </div>
      </div>

      {/* Analytics Summary */}
      {analytics && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
          <div className="glass-panel" style={{ padding: 16 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <BarChart3 size={14} color="var(--turquoise)" /> Fleet TEU Capacity
            </div>
            <div className="font-display" style={{ fontSize: 24, fontWeight: 700, marginTop: 6 }}>
              {analytics.fleet_teu_capacity.toLocaleString()} TEU
            </div>
          </div>
          <div className="glass-panel" style={{ padding: 16 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={14} color="var(--sky-blue)" /> Active Accounts
            </div>
            <div className="font-display" style={{ fontSize: 24, fontWeight: 700, marginTop: 6 }}>
              {analytics.active_users} / {analytics.total_users}
            </div>
          </div>
          <div className="glass-panel" style={{ padding: 16 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Monitored Vessels</div>
            <div className="font-display" style={{ fontSize: 24, fontWeight: 700, marginTop: 6 }}>
              {vessels.length} Active
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        {/* User Management */}
        <div className="glass-panel" style={{ padding: 18 }}>
          <h3 className="font-display" style={{ fontSize: 15, marginBottom: 12 }}>User &amp; Role Management</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {users.map((u) => (
              <div
                key={u.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  gap: 10,
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{u.full_name}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{u.email}</div>
                </div>
                <select
                  className="input-field"
                  style={{ width: 115, padding: '6px 8px', fontSize: 12 }}
                  value={u.role}
                  onChange={(e) => handleRoleChange(u.id, e.target.value, u.is_active)}
                >
                  <option value="operator">operator</option>
                  <option value="analyst">analyst</option>
                  <option value="admin">admin</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Publish Notification */}
        <div className="glass-panel" style={{ padding: 18 }}>
          <h3 className="font-display" style={{ fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <BellPlus size={16} color="var(--lavender)" /> Dispatch Maritime Alert
          </h3>
          <form onSubmit={handleCreateAlert} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <select
              className="input-field"
              value={alertSeverity}
              onChange={(e) => setAlertSeverity(e.target.value as any)}
            >
              <option value="info">Info Advisory</option>
              <option value="warning">Weather / Berth Warning</option>
              <option value="critical">Critical Maritime Alert</option>
            </select>
            <input
              className="input-field"
              placeholder="Alert Title"
              required
              value={alertTitle}
              onChange={(e) => setAlertTitle(e.target.value)}
            />
            <textarea
              className="input-field"
              rows={3}
              placeholder="Alert details for harbour operators..."
              required
              value={alertMessage}
              onChange={(e) => setAlertMessage(e.target.value)}
            />
            <button type="submit" className="btn-primary">Publish Notification</button>
          </form>
        </div>
      </div>

      {/* Ports & Container Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <div className="glass-panel" style={{ padding: 18 }}>
          <h3 className="font-display" style={{ fontSize: 15, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Anchor size={16} color="var(--turquoise)" /> Port Registry
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
            {ports.map((p) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  fontSize: 12,
                }}
              >
                <div>
                  <strong>{p.name}</strong> ({p.code}) · {p.country}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePort(p.id)}
                  className="btn-secondary"
                  style={{ padding: '4px 8px' }}
                  title="Remove Port"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreatePort} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input className="input-field" placeholder="Code (e.g. INCOK)" required value={newPortCode} onChange={(e) => setNewPortCode(e.target.value)} />
            <input className="input-field" placeholder="Port Name" required value={newPortName} onChange={(e) => setNewPortName(e.target.value)} />
            <input className="input-field" placeholder="Country" required value={newPortCountry} onChange={(e) => setNewPortCountry(e.target.value)} />
            <div style={{ display: 'flex', gap: 6 }}>
              <input className="input-field" placeholder="Lat" value={newPortLat} onChange={(e) => setNewPortLat(e.target.value)} />
              <input className="input-field" placeholder="Lon" value={newPortLon} onChange={(e) => setNewPortLon(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary" style={{ gridColumn: '1 / -1' }}>Add Port</button>
          </form>
        </div>

        <div className="glass-panel" style={{ padding: 18 }}>
          <h3 className="font-display" style={{ fontSize: 15, marginBottom: 12 }}>Container Status Overrides</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {containers.map((c) => (
              <div
                key={c.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  fontSize: 12,
                }}
              >
                <div>
                  <span className="font-mono" style={{ fontWeight: 600, color: 'var(--turquoise)' }}>{c.container_id}</span>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{c.cargo_category}</div>
                </div>
                <select
                  className="input-field"
                  style={{ width: 135, padding: '6px 8px', fontSize: 12 }}
                  value={c.status}
                  onChange={(e) => handleContainerStatus(c.id, e.target.value)}
                >
                  <option value="In Transit">In Transit</option>
                  <option value="Loading">Loading</option>
                  <option value="Unloading">Unloading</option>
                  <option value="Port Storage">Port Storage</option>
                  <option value="Cleared">Cleared</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
