import React, { useEffect, useState } from 'react';
import {
  Activity,
  Anchor,
  Bell,
  Box,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Compass,
  Eye,
  Gauge,
  Globe,
  LogOut,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Navigation,
  Radar,
  Radio,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Sun,
  Waves,
  Wind,
} from 'lucide-react';
import { apiFetch, clearToken, getToken } from './api/client';
import { AuthPage } from './components/auth/AuthPage';
import { PortPulseLogo } from './components/common/PortPulseLogo';
import { CAMERA_MODES, CameraMode, OceanScene } from './components/ocean/OceanScene';
import { RouteMap } from './components/map/RouteMap';
import { LiveSeascapeAISMap } from './components/map/LiveSeascapeAISMap';
import { ContainersView } from './components/containers/ContainersView';
import { EnvironmentView } from './components/environment/EnvironmentView';
import { AIFuelBerthView } from './components/ai/AIFuelBerthView';
import { PortOperationsView } from './components/ports/PortOperationsView';
import {
  CongestionView,
  ReportsAlertsView,
  RestrictionsView,
  SettingsView,
  TrafficConflictView,
} from './components/intelligence/MaritimeModulesView';
import { AdminView } from './components/admin/AdminView';
import { ContainerItem, DashboardSummary, User, VesselInfo } from './types/maritime';

type TabId =
  | 'overview'
  | 'ocean3d'
  | 'routes'
  | 'ports'
  | 'containers'
  | 'ai_berth'
  | 'congestion'
  | 'jit_speed'
  | 'traffic'
  | 'restrictions'
  | 'environment'
  | 'reports'
  | 'settings'
  | 'admin';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('overview');

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [containers, setContainers] = useState<ContainerItem[]>([]);
  const [selectedVessel, setSelectedVessel] = useState<VesselInfo | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<'ALL' | 'ROUTE_A' | 'ROUTE_B'>('ALL');
  const [selectedPortCode, setSelectedPortCode] = useState<string>('INMAA');
  const [cameraMode, setCameraMode] = useState<CameraMode>('Drone Aerial View');
  const [overviewCanvasMode, setOverviewCanvasMode] = useState<'3D' | '2D' | 'Aerial'>('3D');
  const [oceanViewType, setOceanViewType] = useState<'twin' | 'drone_video' | 'live_feed'>('twin');
  const [aisStatus, setAisStatus] = useState<{
    live_ais_connected: boolean;
    provider: string;
    area?: string;
    status_text?: string;
    last_updated?: string | null;
    snapshot_checked_at?: string | null;
    live_vessel_count?: number;
    camera_status: string;
  } | null>(null);
  const [oceanFullscreen, setOceanFullscreen] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [wsTickCount, setWsTickCount] = useState(0);
  const [distanceUnit, setDistanceUnit] = useState<'km' | 'nm'>('km');
  const [liveTime, setLiveTime] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const [simOrigin, setSimOrigin] = useState('INMAA');
  const [simDest, setSimDest] = useState('SGSIN');
  const [simVesselId, setSimVesselId] = useState<number>(1);
  const [simDate, setSimDate] = useState('2026-12-10T08:00');
  const [simResult, setSimResult] = useState<any>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    apiFetch<User>('/api/auth/me')
      .then((u) => setUser(u))
      .catch(() => clearToken())
      .finally(() => setAuthChecked(true));
  }, []);

  const loadOperationalData = async () => {
    try {
      const [sum, cont, ais] = await Promise.all([
        apiFetch<DashboardSummary>('/api/dashboard/summary'),
        apiFetch<ContainerItem[]>('/api/containers'),
        apiFetch<{ live_ais_connected: boolean; provider: string; camera_status: string }>('/api/ais/status'),
      ]);
      setSummary(sum);
      setContainers(cont);
      setAisStatus(ais);
      if (!selectedVessel && sum.vessels.length > 0) {
        setSelectedVessel(sum.vessels[0]);
        setSimVesselId(sum.vessels[0].id);
      }
    } catch {
      // handled gracefully
    }
  };

  useEffect(() => {
    if (!user) return;
    loadOperationalData();

    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const connectWs = () => {
      if (disposed) return;
      const configuredWsUrl = import.meta.env.VITE_WS_URL as string | undefined;
      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = configuredWsUrl || `${wsProto}//${window.location.host}/ws/telemetry`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connectWs, 2000);
        }
      };
      ws.onerror = () => setWsConnected(false);
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'telemetry_tick') {
            setWsTickCount((c) => c + 1);
            setSummary((prev) =>
              prev
                ? {
                    ...prev,
                    vessels: msg.vessels || prev.vessels,
                    environment: msg.environment || prev.environment,
                  }
                : prev
            );
            if (msg.ais_status) {
              setAisStatus(msg.ais_status);
            }
            setSelectedVessel((prevSel) => {
              if (!prevSel || !msg.vessels) return prevSel;
              return msg.vessels.find((v: VesselInfo) => v.id === prevSel.id) || prevSel;
            });
          }
        } catch {
          // ignore
        }
      };
    };

    connectWs();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [user]);

  const handleLogout = () => {
    clearToken();
    setUser(null);
    setSummary(null);
    setActiveTab('overview');
  };

  const handleAckAlert = async (id: number) => {
    await apiFetch(`/api/notifications/${id}/acknowledge`, { method: 'POST' });
    loadOperationalData();
  };

  const handleRunRouteSim = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<any>('/api/routes/simulate', {
      method: 'POST',
      body: JSON.stringify({
        origin_code: simOrigin,
        destination_code: simDest,
        vessel_id: simVesselId,
        departure_datetime: simDate,
      }),
    });
    setSimResult(res);
  };

  if (!authChecked) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center', justifyContent: 'center', color: '#082B43' }}>
        <PortPulseLogo showTagline lightText={false} />
        <div className="font-display" style={{ fontSize: 14, color: '#176B91' }}>
          Initializing Maritime Digital Twin...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onSuccess={(u) => setUser(u)} isDark={isDark} onToggleTheme={() => setIsDark(!isDark)} />;
  }

  const activeEnv = summary?.environment?.ports?.[selectedPortCode] || summary?.environment?.ports?.INMAA;
  const activePort = summary?.ports.find((p) => p.code === selectedPortCode) || summary?.ports[0];
  const waveHeight = activeEnv?.wave_height_m ?? 1.45;
  const windSpeed = activeEnv?.wind_speed_kn ?? 14.0;
  const windDir = activeEnv?.wind_direction_deg ?? 70;

  const totalAvailableBerths = summary
    ? summary.ports.reduce((acc, p) => acc + Math.max(0, p.berths_total - p.berths_occupied), 0)
    : 0;
  const unreadAlerts = summary ? summary.notifications.filter((n) => !n.acknowledged).length : 0;

  const navItems: { id: TabId; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: <Compass size={15} /> },
    { id: 'ocean3d', label: 'Digital Twin Simulation', icon: <Waves size={15} /> },
    { id: 'routes', label: 'Shipping Routes', icon: <Globe size={15} /> },
    { id: 'ports', label: 'Port Operations', icon: <Anchor size={15} /> },
    { id: 'containers', label: 'Container Management', icon: <Box size={15} /> },
    { id: 'ai_berth', label: 'AI Berth Prediction', icon: <BrainCircuit size={15} /> },
    { id: 'congestion', label: 'Congestion Intelligence', icon: <Activity size={15} /> },
    { id: 'jit_speed', label: 'JIT Speed Optimizer', icon: <Gauge size={15} /> },
    { id: 'traffic', label: 'Traffic Conflict Awareness', icon: <Radar size={15} /> },
    { id: 'restrictions', label: 'Operational Restrictions', icon: <ShieldAlert size={15} /> },
    { id: 'environment', label: 'Weather Intelligence', icon: <Wind size={15} /> },
    { id: 'reports', label: 'Reports & Alerts', icon: <Bell size={15} />, badge: unreadAlerts > 0 ? unreadAlerts : undefined },
    { id: 'settings', label: 'Settings', icon: <Settings size={15} /> },
    ...(user.role === 'admin'
      ? [{ id: 'admin' as TabId, label: 'Admin Settings', icon: <ShieldCheck size={15} /> }]
      : []),
  ];

  const berthUtilPct = activePort
    ? Math.round((activePort.berths_occupied / Math.max(1, activePort.berths_total)) * 1000) / 10
    : 92.5;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexWrap: 'nowrap' }}>
      {/* Left Navigation Sidebar matching reference */}
      <aside
        style={{
          width: 244,
          flexShrink: 0,
          background: 'var(--sidebar-bg)',
          borderRight: '1px solid rgba(248, 250, 252, 0.16)',
          padding: '18px 12px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          height: '100vh',
          color: '#F8FAFC',
          zIndex: 30,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ padding: '0 6px' }}>
            <PortPulseLogo compact />
          </div>

          <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto', maxHeight: 'calc(100vh - 235px)', paddingRight: 2 }}>
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '7.5px 10px',
                    borderRadius: 9,
                    border: active ? '1px solid rgba(45, 212, 191, 0.55)' : '1px solid transparent',
                    background: active
                      ? 'linear-gradient(90deg, rgba(37, 99, 235, 0.35), rgba(20, 184, 166, 0.28))'
                      : 'transparent',
                    color: active ? '#faf6ed' : '#d7ecea',
                    fontSize: 12,
                    fontWeight: active ? 600 : 500,
                    cursor: 'pointer',
                    textAlign: 'left',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      style={{
                        background: 'linear-gradient(90deg, #2563eb, #14b8a6)',
                        color: '#faf6ed',
                        borderRadius: 999,
                        padding: '1px 6px',
                        fontSize: 10,
                        fontWeight: 700,
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Port Coordinates Mini-Card + Sign Out */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {activePort && (
            <div
              style={{
                padding: '10px',
                borderRadius: 12,
                background: 'rgba(30, 34, 40, 0.86)',
                border: '1px solid rgba(250, 246, 237, 0.24)',
                fontSize: 11.5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                <MapPin size={13} color="#32C5C7" /> {activePort.name}
              </div>
              <div className="font-mono" style={{ fontSize: 10, color: '#8CB8D4', marginTop: 2, marginBottom: 8 }}>
                {activePort.lat.toFixed(4)}° N, {activePort.lon.toFixed(4)}° E
              </div>
              <img
                src="./ocean-aerial-port.jpg"
                alt={activePort.name}
                style={{
                  width: '100%',
                  height: 62,
                  objectFit: 'cover',
                  borderRadius: 8,
                  border: '1px solid rgba(185, 221, 244, 0.22)',
                }}
              />
            </div>
          )}

          <div
            style={{
              padding: '8px 10px',
              borderRadius: 10,
              background: '#474C80',
              color: '#F8F7E2',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: '#F8F7E2', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {user.full_name}
              </div>
              <div style={{ fontSize: 9.5, color: '#F8F7E2', opacity: 0.85, textTransform: 'uppercase', fontWeight: 700 }}>
                {user.role}
              </div>
            </div>
            <button onClick={handleLogout} className="btn-secondary" style={{ padding: '5px 9px', fontSize: 11, color: '#F8F7E2', borderColor: 'rgba(248, 247, 226, 0.35)' }} title="Logout">
              <LogOut size={13} /> Logout
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main style={{ flex: 1, minWidth: 0, position: 'relative' }}>
        {!summary ? (
          <div style={{ padding: 40, textAlign: 'center', color: '#082B43' }}>
            Loading Maritime Telemetry...
          </div>
        ) : activeTab === 'overview' ? (
          /* FULL-BLEED OVERVIEW WITH FLOATING GLASS HUD PANELS MATCHING SCREENSHOT 2 */
          <div style={{ position: 'relative', height: '100vh', width: '100%', overflow: 'hidden' }}>
            {/* Background Live 3D Ocean OR 2D Geographic Route Map OR Aerial Harbour */}
            <div style={{ position: 'absolute', inset: 0 }}>
              {overviewCanvasMode === '3D' ? (
                <OceanScene
                  vessels={summary.vessels}
                  selectedVesselId={selectedVessel?.id ?? null}
                  onSelectVessel={setSelectedVessel}
                  waveHeight={waveHeight}
                  windSpeed={windSpeed}
                  windDirectionDeg={windDir}
                  portCode={selectedPortCode}
                  cameraMode={cameraMode}
                  isDark={isDark}
                />
              ) : overviewCanvasMode === '2D' ? (
                <RouteMap
                  ports={summary.ports}
                  vessels={summary.vessels}
                  routes={summary.routes}
                  selectedRoute={selectedRoute}
                  selectedVesselId={selectedVessel?.id ?? null}
                  onSelectVessel={setSelectedVessel}
                  isDark={isDark}
                />
              ) : (
                /* Aerial Mode: Live Open Waters Seascape Satellite Map with Real AIS Vessels */
                <LiveSeascapeAISMap
                  vessels={
                    summary.vessels.some((v) => v.is_ais_verified)
                      ? summary.vessels.filter((v) => v.is_ais_verified)
                      : summary.vessels
                  }
                  selectedVesselId={selectedVessel?.id ?? null}
                  onSelectVessel={setSelectedVessel}
                  center={
                    summary.vessels.some((v) => v.is_ais_verified)
                      ? [
                          summary.vessels.find((v) => v.is_ais_verified)!.lon,
                          summary.vessels.find((v) => v.is_ais_verified)!.lat,
                        ]
                      : [80.2899, 13.0844]
                  }
                  zoom={6}
                />
              )}
            </div>

            {/* TOP FLOATING KPI + WEATHER + USER BAR */}
            <div
              style={{
                position: 'absolute',
                top: 14,
                left: 16,
                right: 16,
                zIndex: 20,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                alignItems: 'center',
                justifyContent: 'space-between',
                pointerEvents: 'none',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, pointerEvents: 'auto' }}>
                <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Ship size={18} color="#32C5C7" />
                  <div>
                    <div style={{ fontSize: 10, color: '#B9DDF4' }}>Active Vessels</div>
                    <div className="font-display" style={{ fontSize: 19, fontWeight: 700 }}>{summary.kpis.total_ships_in_operation}</div>
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Anchor size={18} color="#B9DDF4" />
                  <div>
                    <div style={{ fontSize: 10, color: '#B9DDF4' }}>Available Berths</div>
                    <div className="font-display" style={{ fontSize: 19, fontWeight: 700, color: '#32C5C7' }}>{totalAvailableBerths}</div>
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Box size={18} color="#32C5C7" />
                  <div>
                    <div style={{ fontSize: 10, color: '#B9DDF4' }}>Containers in Transit</div>
                    <div className="font-display" style={{ fontSize: 19, fontWeight: 700 }}>{summary.kpis.containers_handled}</div>
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Bell size={18} color="#E64B4B" />
                  <div>
                    <div style={{ fontSize: 10, color: '#B9DDF4' }}>Alerts</div>
                    <div className="font-display" style={{ fontSize: 19, fontWeight: 700, color: unreadAlerts > 0 ? '#E64B4B' : '#32C5C7' }}>
                      {unreadAlerts}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'center', pointerEvents: 'auto' }}>
                <div className="glass-panel" style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 11.5 }}>
                  <Wind size={16} color="#32C5C7" />
                  <div>
                    <div className="font-mono" style={{ fontWeight: 700 }}>{activeEnv?.sea_temp_c ?? 28.4}°C</div>
                    <div style={{ fontSize: 10, color: '#B9DDF4' }}>{activeEnv?.condition || 'Maritime Clear'}</div>
                  </div>
                  <div style={{ borderLeft: '1px solid rgba(185,221,244,0.22)', paddingLeft: 10, fontSize: 10.5 }}>
                    <div>Wind: {windSpeed} kn</div>
                    <div>Wave: {waveHeight} m</div>
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                  <span className={wsConnected ? 'badge badge-live' : 'badge badge-warning'}>
                    <Radio size={11} /> {wsConnected ? 'WS LIVE' : 'SYNC'}
                  </span>
                  <span style={{ fontWeight: 600 }}>{user.role.toUpperCase()}</span>
                </div>
              </div>
            </div>

            {/* SECOND ROW FLOATING PORT SELECTOR + 2D/3D & CAMERA CONTROLS */}
            <div
              style={{
                position: 'absolute',
                top: 84,
                left: 16,
                right: 16,
                zIndex: 20,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: 10,
                pointerEvents: 'none',
              }}
            >
              {/* Port Selector Card */}
              <div className="glass-panel" style={{ padding: '12px 16px', pointerEvents: 'auto', minWidth: 255 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <select
                    value={selectedPortCode}
                    onChange={(e) => setSelectedPortCode(e.target.value)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: '#F4F8FC',
                      fontSize: 16,
                      fontWeight: 700,
                      fontFamily: 'Space Grotesk, sans-serif',
                      outline: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <option value="INMAA" style={{ color: '#082B43' }}>Chennai Port</option>
                    <option value="INCUD" style={{ color: '#082B43' }}>Cuddalore Port</option>
                    <option value="SGSIN" style={{ color: '#082B43' }}>Singapore Port</option>
                    <option value="USLAX" style={{ color: '#082B43' }}>Los Angeles Port</option>
                  </select>
                  <span className={summary.environment.is_demo ? 'badge badge-warning' : 'badge badge-live'}>
                    {summary.environment.is_demo ? 'DEMO' : 'LIVE'}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#B9DDF4', marginTop: 3 }}>
                  {overviewCanvasMode === '3D' ? 'Live 3D Ocean Intelligence' : 'Geographic Route Tracking'}
                </div>
                <div className="font-mono" style={{ fontSize: 10, color: '#fb923c', marginTop: 2 }}>
                  Live Clock: {liveTime.toLocaleTimeString()} ({liveTime.getSeconds().toString().padStart(2, '0')}s)
                </div>
              </div>

              {/* 2D / 3D Switcher + Camera + Theme */}
              <div className="glass-panel" style={{ padding: '7px 10px', display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
                <div style={{ display: 'flex', background: 'rgba(4, 19, 31, 0.55)', borderRadius: 999, padding: 2 }}>
                  {(['2D', '3D', 'Aerial'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setOverviewCanvasMode(m)}
                      style={{
                        padding: '5px 11px',
                        borderRadius: 999,
                        border: 'none',
                        background: overviewCanvasMode === m ? '#32C5C7' : 'transparent',
                        color: overviewCanvasMode === m ? '#082B43' : '#B9DDF4',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {overviewCanvasMode === '3D' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Camera size={14} color="#32C5C7" />
                    <select
                      value={cameraMode}
                      onChange={(e) => setCameraMode(e.target.value as CameraMode)}
                      className="input-field"
                      style={{ width: 155, padding: '5px 8px', fontSize: 11.5 }}
                    >
                      {CAMERA_MODES.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 4 }}>
                    {(['ALL', 'ROUTE_A', 'ROUTE_B'] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setSelectedRoute(r)}
                        className="btn-secondary"
                        style={{
                          padding: '4px 9px',
                          fontSize: 11,
                          borderColor: selectedRoute === r ? '#32C5C7' : undefined,
                        }}
                      >
                        {r === 'ALL' ? 'All' : r === 'ROUTE_A' ? 'Chennai→SG' : 'Cuddalore→LA'}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setActiveTab('ocean3d')}
                  className="btn-secondary"
                  style={{ padding: '6px 8px' }}
                  title="Open Full 3D Ocean View"
                >
                  <Maximize2 size={14} />
                </button>
                <button
                  onClick={() => setIsDark(!isDark)}
                  className="btn-secondary"
                  style={{ padding: '6px 8px' }}
                  title="Toggle Sky / Navy Mode"
                >
                  {isDark ? <Sun size={14} /> : <Moon size={14} />}
                </button>
              </div>
            </div>

            {/* BOTTOM 3 FLOATING TELEMETRY CARDS MATCHING SCREENSHOT 2 */}
            <div
              style={{
                position: 'absolute',
                bottom: 14,
                left: 16,
                right: 16,
                zIndex: 20,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
                gap: 12,
                pointerEvents: 'none',
              }}
            >
              {/* Card 1: Ocean Conditions */}
              <div className="glass-panel" style={{ padding: '14px 16px', pointerEvents: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div className="font-display" style={{ fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Waves size={15} color="#32C5C7" /> Ocean Conditions
                  </div>
                  <span className={summary.environment.is_demo ? 'badge badge-warning' : 'badge badge-live'}>
                    {summary.environment.is_demo ? 'DEMO' : 'OPEN-METEO'}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 10, alignItems: 'center', fontSize: 11.5 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#B9DDF4' }}>Wind Speed</span>
                      <strong className="font-mono">{windSpeed} kn</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#B9DDF4' }}>Wave Height</span>
                      <strong className="font-mono">{waveHeight} m</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#B9DDF4' }}>Wave Dir</span>
                      <strong className="font-mono">{windDir}°</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#B9DDF4' }}>Tide Level</span>
                      <strong className="font-mono">{activeEnv?.tide_level_m ?? 1.2} m</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ color: '#B9DDF4' }}>Visibility</span>
                      <strong className="font-mono">{activeEnv?.visibility_km ?? 14} km</strong>
                    </div>
                  </div>
                  {/* Flowing 3D Wave Swoosh */}
                  <svg viewBox="0 0 140 64" style={{ width: '100%', height: 68 }}>
                    <defs>
                      <linearGradient id="waveSwooshFill" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#32C5C7" stopOpacity="0.48" />
                        <stop offset="60%" stopColor="#0E8AC7" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.06" />
                      </linearGradient>
                      <linearGradient id="waveSwooshStroke" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#32C5C7" />
                        <stop offset="55%" stopColor="#B9DDF4" />
                        <stop offset="100%" stopColor="#8B5CF6" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M2 42 C 26 14, 48 52, 74 28 C 98 6, 118 44, 138 18 L 138 62 L 2 62 Z"
                      fill="url(#waveSwooshFill)"
                    />
                    <path
                      d="M2 42 C 26 14, 48 52, 74 28 C 98 6, 118 44, 138 18"
                      fill="none"
                      stroke="url(#waveSwooshStroke)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <path
                      d="M2 48 C 28 24, 52 56, 78 35 C 102 15, 120 48, 138 25"
                      fill="none"
                      stroke="rgba(185, 221, 244, 0.45)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Card 2: Live Vessel Movement */}
              <div className="glass-panel" style={{ padding: '14px 16px', pointerEvents: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div className="font-display" style={{ fontSize: 14, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Ship size={15} color="#32C5C7" /> Vessel Movement
                  </div>
                  {selectedVessel && (
                    <span className={selectedVessel.is_ais_verified ? 'badge badge-live' : 'badge badge-sim'}>
                      {selectedVessel.is_ais_verified ? 'AIS TAGGED' : 'SIMULATED'}
                    </span>
                  )}
                </div>

                {selectedVessel && (
                  <div style={{ display: 'grid', gridTemplateColumns: '84px 1fr', gap: 12, alignItems: 'center' }}>
                    <img
                      src="./ocean-hero.jpg"
                      alt={selectedVessel.name}
                      style={{
                        width: 84,
                        height: 68,
                        objectFit: 'cover',
                        borderRadius: 10,
                        border: '1px solid rgba(185, 221, 244, 0.25)',
                      }}
                    />
                    <div style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <select
                          value={selectedVessel.id}
                          onChange={(e) => {
                            const found = summary.vessels.find((v) => v.id === Number(e.target.value));
                            if (found) setSelectedVessel(found);
                          }}
                          style={{
                            background: 'rgba(4, 19, 31, 0.5)',
                            border: '1px solid rgba(185, 221, 244, 0.25)',
                            borderRadius: 7,
                            color: '#F4F8FC',
                            padding: '3px 7px',
                            fontWeight: 700,
                            fontSize: 11.5,
                            maxWidth: 155,
                          }}
                        >
                          {summary.vessels.map((v) => (
                            <option key={v.id} value={v.id} style={{ color: '#082B43' }}>
                              {v.name}
                            </option>
                          ))}
                        </select>
                        <span className="font-mono" style={{ fontSize: 10, color: '#8CB8D4' }}>
                          IMO {selectedVessel.imo}
                        </span>
                      </div>

                      <div style={{ fontSize: 11, color: '#B9DDF4', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {selectedVessel.origin_port} → <strong style={{ color: '#32C5C7' }}>{selectedVessel.destination_port}</strong>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10.5, marginBottom: 3 }}>
                          <span className="font-mono">
                            {Math.round(((selectedVessel.route_code === 'ROUTE_B' ? 10240 : 1590) * 1.852 * selectedVessel.progress_pct) / 100).toLocaleString()} / {Math.round((selectedVessel.route_code === 'ROUTE_B' ? 10240 : 1590) * 1.852).toLocaleString()} km
                          </span>
                          <span className="font-mono" style={{ color: '#f97316', fontWeight: 700 }}>
                            {selectedVessel.progress_pct.toFixed(1)}%
                          </span>
                        </div>
                        <div style={{ height: 6, borderRadius: 999, background: 'rgba(250, 246, 237, 0.16)', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${selectedVessel.progress_pct}%`,
                              height: '100%',
                              background: 'linear-gradient(90deg, #2563eb, #0284c7, #2dd4bf)',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Card 3: Port Performance */}
              <div className="glass-panel" style={{ padding: '14px 16px', pointerEvents: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div className="font-display" style={{ fontSize: 14, fontWeight: 700 }}>Port Performance</div>
                  <span className="badge badge-forecast">{activePort?.code}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  {/* Circular Berth Utilization Ring */}
                  <div
                    style={{
                      width: 78,
                      height: 78,
                      borderRadius: '50%',
                      background: `conic-gradient(#32C5C7 ${berthUtilPct * 3.6}deg, rgba(185, 221, 244, 0.16) 0deg)`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: '50%',
                        background: '#1e2228',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span className="font-display" style={{ fontSize: 15, fontWeight: 700 }}>{berthUtilPct}%</span>
                    </div>
                  </div>

                  <div style={{ fontSize: 11.5, display: 'flex', flexDirection: 'column', gap: 3, flex: 1 }}>
                    <div style={{ color: '#B9DDF4' }}>Avg. Waiting Time</div>
                    <div className="font-display" style={{ fontSize: 18, fontWeight: 700 }}>
                      {activePort?.avg_wait_hours ?? 3.8} hrs
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: berthUtilPct > 80 ? '#fbbf24' : '#22c55e' }} />
                      <span>Congestion: <strong>{berthUtilPct > 80 ? 'Moderate' : 'Nominal'}</strong></span>
                    </div>
                    <svg viewBox="0 0 130 32" style={{ width: '100%', height: 28, marginTop: 2 }}>
                      <defs>
                        <linearGradient id="perfSwoosh" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#0E8AC7" />
                          <stop offset="60%" stopColor="#32C5C7" />
                          <stop offset="100%" stopColor="#8B5CF6" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M2 26 C 28 24, 42 12, 66 17 C 90 22, 108 8, 128 4 L 128 30 L 2 30 Z"
                        fill="rgba(50, 197, 199, 0.16)"
                      />
                      <path
                        d="M2 26 C 28 24, 42 12, 66 17 C 90 22, 108 8, 128 4"
                        fill="none"
                        stroke="url(#perfSwoosh)"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: '20px 24px' }}>
            {activeTab === 'ocean3d' && (
              <div
                className="glass-panel"
                style={{
                  padding: 16,
                  height: oceanFullscreen ? '100vh' : 'calc(100vh - 48px)',
                  width: oceanFullscreen ? '100vw' : 'auto',
                  position: oceanFullscreen ? 'fixed' : 'relative',
                  top: oceanFullscreen ? 0 : undefined,
                  left: oceanFullscreen ? 0 : undefined,
                  zIndex: oceanFullscreen ? 100 : undefined,
                  borderRadius: oceanFullscreen ? 0 : 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <h2 className="font-display" style={{ fontSize: 18 }}>
                      Real-Time 3D Ocean — {activeEnv?.port_name} ({selectedPortCode})
                    </h2>
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {summary.environment.provider} · {waveHeight}m swell, {windSpeed}kn wind ({windDir}°)
                    </p>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        onClick={() => {
                          setOceanViewType('twin');
                          if (cameraMode === 'AI Drone Flyover') setCameraMode('Drone Aerial View');
                        }}
                        className="btn-secondary"
                        style={{
                          padding: '6px 10px',
                          fontSize: 11.5,
                          borderColor: oceanViewType === 'twin' ? '#32C5C7' : undefined,
                          color: oceanViewType === 'twin' ? '#32C5C7' : undefined,
                        }}
                      >
                        3D Digital Twin
                      </button>
                      <button
                        onClick={() => {
                          setOceanViewType('drone_video');
                          setCameraMode('AI Drone Flyover');
                        }}
                        className="btn-secondary"
                        style={{
                          padding: '6px 10px',
                          fontSize: 11.5,
                          borderColor: oceanViewType === 'drone_video' ? '#32C5C7' : undefined,
                          color: oceanViewType === 'drone_video' ? '#32C5C7' : undefined,
                        }}
                      >
                        AI Drone Flyover
                      </button>
                      <button
                        onClick={() => setOceanViewType('live_feed')}
                        className="btn-secondary"
                        style={{
                          padding: '6px 10px',
                          fontSize: 11.5,
                          borderColor: oceanViewType === 'live_feed' ? '#32C5C7' : undefined,
                          color: oceanViewType === 'live_feed' ? '#32C5C7' : undefined,
                        }}
                      >
                        Live Camera &amp; AIS
                      </button>
                    </div>

                    <select
                      className="input-field"
                      style={{ width: 185, padding: '6px 10px', fontSize: 12 }}
                      value={selectedPortCode}
                      onChange={(e) => setSelectedPortCode(e.target.value)}
                    >
                      <option value="INMAA">Chennai Port (INMAA)</option>
                      <option value="INCUD">Cuddalore Port (INCUD)</option>
                      <option value="SGSIN">Singapore Port (SGSIN)</option>
                      <option value="USLAX">Los Angeles Port (USLAX)</option>
                    </select>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Camera size={14} color="#32C5C7" />
                      <select
                        className="input-field"
                        style={{ width: 180, padding: '6px 10px', fontSize: 12 }}
                        value={cameraMode}
                        onChange={(e) => setCameraMode(e.target.value as CameraMode)}
                      >
                        {CAMERA_MODES.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={() => setOceanFullscreen(!oceanFullscreen)}
                      className="btn-secondary"
                      style={{ padding: '6px 10px', fontSize: 12 }}
                    >
                      {oceanFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                      {oceanFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  {oceanViewType === 'drone_video' ? (
                    <span className="badge badge-sim">
                      AI-GENERATED / SIMULATED DRONE FLYOVER — NOT LIVE CAMERA FOOTAGE
                    </span>
                  ) : oceanViewType === 'live_feed' ? (
                    <span className={aisStatus?.live_ais_connected ? 'badge badge-live' : 'badge badge-warning'}>
                      {aisStatus?.provider} · {aisStatus?.status_text || 'Checking...'}
                      {aisStatus?.last_updated ? ` · Updated: ${new Date(aisStatus.last_updated).toLocaleTimeString()}` : ''}
                    </span>
                  ) : (
                    <span className="badge badge-sim">
                      SIMULATED 3D DIGITAL TWIN · Weather: {summary.environment.is_demo ? 'DEMO MODE' : 'LIVE API'}
                    </span>
                  )}
                  {selectedVessel && (
                    <span className="font-mono" style={{ fontSize: 11, color: '#32C5C7' }}>
                      Selected: {selectedVessel.name} ({selectedVessel.lat.toFixed(2)}°, {selectedVessel.lon.toFixed(2)}° · {selectedVessel.speed_knots} kn)
                    </span>
                  )}
                </div>

                <div style={{ flex: 1, position: 'relative' }}>
                  {oceanViewType === 'live_feed' ? (
                    <div
                      style={{
                        height: '100%',
                        borderRadius: 12,
                        border: '1px solid var(--border-subtle)',
                        background: 'var(--bg-surface)',
                        padding: 16,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                        overflowY: 'auto',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                        <div>
                          <span className={aisStatus?.live_ais_connected ? 'badge badge-live' : 'badge badge-warning'} style={{ marginBottom: 4 }}>
                            {aisStatus?.live_ais_connected ? 'OPEN WATERS AIS CONNECTED' : 'OPEN WATERS AIS DISCONNECTED'} · {liveTime.toLocaleTimeString()}
                          </span>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            Seascape AIS Chart · {aisStatus?.status_text} · Actual Live Vessels:{' '}
                            <strong>{summary.vessels.filter((v) => v.is_ais_verified).length}</strong>
                            {aisStatus?.snapshot_checked_at
                              ? ` · Snapshot Checked: ${new Date(aisStatus.snapshot_checked_at).toLocaleTimeString()}`
                              : ''}{' '}
                            ·{' '}
                            <a
                              href="https://openwaters.io/ais/stations/station:ed25519:Kb9nxxc-IBzcqAH45Xwc9GRsocziN-1l7-sHB0Ew4yQ"
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#2dd4bf', textDecoration: 'underline' }}
                            >
                              Open Waters Station
                            </a>
                          </div>
                        </div>
                        <span className="badge badge-forecast">
                          Wave {waveHeight}m · Wind {windSpeed}kn · {activeEnv?.sea_temp_c ?? 28.4}°C
                        </span>
                      </div>

                      {summary.vessels.filter((v) => v.is_ais_verified).length === 0 ? (
                        <div
                          style={{
                            padding: '10px 14px',
                            borderRadius: 10,
                            background: 'rgba(245, 158, 11, 0.14)',
                            border: '1px solid rgba(245, 158, 11, 0.42)',
                            color: '#fde68a',
                            fontSize: 12,
                          }}
                        >
                          <strong>0 live AIS vessels</strong> currently reported by Open Waters receivers in the Bay of Bengal region [8,76,20,88]. Snapshot &amp; WebSocket stream are active — simulated vessels are never displayed as live AIS data.
                        </div>
                      ) : (
                        <div style={{ fontSize: 11.5, color: '#5eead4' }}>
                          Displaying <strong>{summary.vessels.filter((v) => v.is_ais_verified).length} live Open Waters AIS vessels</strong> at actual coordinates (click any vessel to inspect MMSI, speed, heading &amp; position).
                        </div>
                      )}

                      <div style={{ flex: 1, minHeight: 330 }}>
                        <LiveSeascapeAISMap
                          vessels={summary.vessels.filter((v) => v.is_ais_verified)}
                          selectedVesselId={selectedVessel?.id ?? null}
                          onSelectVessel={setSelectedVessel}
                          center={
                            summary.vessels.some((v) => v.is_ais_verified)
                              ? [
                                  summary.vessels.find((v) => v.is_ais_verified)!.lon,
                                  summary.vessels.find((v) => v.is_ais_verified)!.lat,
                                ]
                              : selectedPortCode === 'INCUD'
                              ? [79.7667, 11.7167]
                              : selectedPortCode === 'SGSIN'
                              ? [103.822, 1.2644]
                              : selectedPortCode === 'USLAX'
                              ? [-118.2719, 33.7405]
                              : [80.2899, 13.0844]
                          }
                          zoom={5}
                        />
                      </div>
                    </div>
                  ) : (
                    <OceanScene
                      vessels={summary.vessels}
                      selectedVesselId={selectedVessel?.id ?? null}
                      onSelectVessel={setSelectedVessel}
                      waveHeight={waveHeight}
                      windSpeed={windSpeed}
                      windDirectionDeg={windDir}
                      portCode={selectedPortCode}
                      cameraMode={cameraMode}
                      isDark={isDark}
                    />
                  )}
                </div>
              </div>
            )}

            {activeTab === 'routes' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div className="glass-panel" style={{ padding: 18 }}>
                  <h3 className="font-display" style={{ fontSize: 16, marginBottom: 12 }}>
                    International Route Selection &amp; Voyage Simulator
                  </h3>
                  <form onSubmit={handleRunRouteSim} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, alignItems: 'end' }}>
                    <div>
                      <label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Origin Port</label>
                      <select className="input-field" value={simOrigin} onChange={(e) => setSimOrigin(e.target.value)}>
                        <option value="INMAA">Chennai Port (INMAA)</option>
                        <option value="INCUD">Cuddalore Port (INCUD)</option>
                        <option value="SGSIN">Singapore Port (SGSIN)</option>
                        <option value="USLAX">Port of Los Angeles (USLAX)</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Destination Port</label>
                      <select className="input-field" value={simDest} onChange={(e) => setSimDest(e.target.value)}>
                        <option value="SGSIN">Singapore Port (SGSIN)</option>
                        <option value="INMAA">Chennai Port (INMAA)</option>
                        <option value="INCUD">Cuddalore Port (INCUD)</option>
                        <option value="USLAX">Port of Los Angeles (USLAX)</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Vessel</label>
                      <select className="input-field" value={simVesselId} onChange={(e) => setSimVesselId(Number(e.target.value))}>
                        {summary.vessels.map((v) => (
                          <option key={v.id} value={v.id}>{v.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>Departure Date/Time</label>
                      <input className="input-field" type="datetime-local" value={simDate} onChange={(e) => setSimDate(e.target.value)} />
                    </div>
                    <button type="submit" className="btn-primary">Simulate Route</button>
                  </form>

                  {simResult && (
                    <div style={{ marginTop: 14, padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', fontSize: 12, display: 'flex', flexWrap: 'wrap', gap: 18 }}>
                      <span><strong>{simResult.origin} → {simResult.destination}</strong> ({simResult.distance_nm} NM)</span>
                      <span>Dest Wave: <strong>{simResult.environment.wave_height_m}m</strong></span>
                      <span>AI Wait: <strong>{simResult.prediction.berth_prediction.predicted_wait_hours}h</strong></span>
                      <span style={{ color: '#32C5C7' }}>JIT Fuel Savings: <strong>{simResult.prediction.savings.fuel_saved_tons} t</strong></span>
                    </div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 14 }}>
                  {Object.values(summary.routes).map((route) => {
                    const vesselOnRoute = summary.vessels.find((v) => v.route_code === route.code);
                    return (
                      <div key={route.code} className="glass-panel" style={{ padding: 18 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span className="badge badge-sim">{route.code} · SIMULATED</span>
                          <span className="font-mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            {route.distance_nm.toLocaleString()} NM · ~{route.typical_days} days
                          </span>
                        </div>
                        <h3 className="font-display" style={{ fontSize: 16, marginBottom: 6 }}>{route.name}</h3>
                        {vesselOnRoute && (
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div>
                              Vessel: <strong style={{ color: '#F4F8FC' }}>{vesselOnRoute.name}</strong> ({vesselOnRoute.speed_knots} kn)
                            </div>
                            <div>
                              Position: <span className="font-mono">{vesselOnRoute.lat}°, {vesselOnRoute.lon}°</span>
                            </div>
                            <div>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
                                <span>Voyage Progress</span>
                                <span className="font-mono" style={{ color: '#32C5C7' }}>{vesselOnRoute.progress_pct.toFixed(1)}%</span>
                              </div>
                              <div style={{ height: 7, borderRadius: 999, background: 'rgba(185, 221, 244, 0.16)', overflow: 'hidden' }}>
                                <div style={{ width: `${vesselOnRoute.progress_pct}%`, height: '100%', background: 'linear-gradient(90deg, #176B91, #32C5C7)' }} />
                              </div>
                            </div>
                            <div>ETA: {new Date(vesselOnRoute.eta_utc).toUTCString()}</div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* AI Ship Classification & Non-Clashing Route Key */}
                <div className="glass-panel" style={{ padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                    <h3 className="font-display" style={{ fontSize: 15 }}>
                      AI Route Separation &amp; Ship Classification Key
                    </h3>
                    <span className="badge badge-live">ZERO ROUTE CLASH · AI LANE ASSIGNED</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                    {summary.vessels.map((v, idx) => (
                      <div
                        key={v.id}
                        onClick={() => setSelectedVessel(v)}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          background: 'var(--bg-elevated)',
                          border: selectedVessel?.id === v.id ? '1px solid #f97316' : '1px solid var(--border-subtle)',
                          cursor: 'pointer',
                          fontSize: 12,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <span className="font-mono" style={{ fontWeight: 700, color: '#f97316', fontSize: 11 }}>
                            AI-KEY-{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="badge badge-live">LANE {idx + 1} CLEAR</span>
                        </div>
                        <div style={{ fontWeight: 700 }}>{v.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                          Class: <strong>{v.vessel_type}</strong> · {v.route_code}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: 14, height: 520, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <h3 className="font-display" style={{ fontSize: 15 }}>Global World Maritime Map &amp; Live Corridors</h3>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {(['ALL', 'ROUTE_A', 'ROUTE_B'] as const).map((r) => (
                        <button
                          key={r}
                          onClick={() => setSelectedRoute(r)}
                          className="btn-secondary"
                          style={{
                            padding: '5px 10px',
                            fontSize: 11.5,
                            borderColor: selectedRoute === r ? '#f97316' : undefined,
                            color: selectedRoute === r ? '#f97316' : undefined,
                          }}
                        >
                          {r === 'ALL' ? 'Full World Map' : r === 'ROUTE_A' ? 'Chennai → Singapore' : 'Cuddalore → Los Angeles'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <RouteMap
                      ports={summary.ports}
                      vessels={summary.vessels}
                      routes={summary.routes}
                      selectedRoute={selectedRoute}
                      selectedVesselId={selectedVessel?.id ?? null}
                      onSelectVessel={setSelectedVessel}
                      isDark={isDark}
                      customWaypoints={simResult?.waypoints}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'ports' && (
              <PortOperationsView
                ports={summary.ports}
                vessels={summary.vessels}
                containers={containers}
                environmentPorts={summary.environment.ports}
                isDark={isDark}
              />
            )}
            {(activeTab === 'ai_berth' || activeTab === 'jit_speed') && <AIFuelBerthView vessels={summary.vessels} />}
            {activeTab === 'congestion' && <CongestionView ports={summary.ports} vessels={summary.vessels} />}
            {activeTab === 'traffic' && <TrafficConflictView vessels={summary.vessels} />}
            {activeTab === 'restrictions' && <RestrictionsView environment={summary.environment} />}
            {activeTab === 'containers' && <ContainersView containers={containers} />}
            {activeTab === 'reports' && (
              <ReportsAlertsView
                notifications={summary.notifications}
                onAck={handleAckAlert}
                vessels={summary.vessels}
                ports={summary.ports}
              />
            )}
            {activeTab === 'settings' && (
              <SettingsView
                wsConnected={wsConnected}
                distanceUnit={distanceUnit}
                onChangeUnit={setDistanceUnit}
              />
            )}
            {activeTab === 'environment' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <EnvironmentView environment={summary.environment} />
                <div className="glass-panel" style={{ padding: 18 }}>
                  <h3 className="font-display" style={{ fontSize: 16, marginBottom: 12 }}>Active Alerts &amp; Advisories</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {summary.notifications.map((n) => (
                      <div key={n.id} style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{n.title}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{n.message}</div>
                        </div>
                        {!n.acknowledged && (
                          <button onClick={() => handleAckAlert(n.id)} className="btn-secondary" style={{ fontSize: 11 }}>
                            <CheckCircle2 size={13} /> Acknowledge
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {activeTab === 'admin' && user.role === 'admin' && (
              <AdminView
                ports={summary.ports}
                vessels={summary.vessels}
                containers={containers}
                onRefresh={loadOperationalData}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
