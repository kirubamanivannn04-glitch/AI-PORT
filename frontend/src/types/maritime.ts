export interface User {
  id: number;
  email: string;
  full_name: string;
  role: 'operator' | 'analyst' | 'admin';
  auth_provider: string;
  is_active: boolean;
}

export interface PortInfo {
  id: number;
  code: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  berths_total: number;
  berths_occupied: number;
  avg_wait_hours: number;
  efficiency_pct: number;
  status: string;
}

export interface VesselInfo {
  id: number;
  imo: string;
  mmsi: string;
  name: string;
  vessel_type: string;
  flag: string;
  route_code: string;
  origin_port: string;
  destination_port: string;
  lat: number;
  lon: number;
  heading: number;
  speed_knots: number;
  progress_pct: number;
  eta_utc: string;
  status: string;
  is_ais_verified: boolean;
  source_label: string;
  teu_capacity: number;
}

export interface RouteWaypoint {
  lat: number;
  lon: number;
}

export interface RouteData {
  code: string;
  name: string;
  origin: { code: string; name: string; country: string; lat: number; lon: number };
  destination: { code: string; name: string; country: string; lat: number; lon: number };
  distance_nm: number;
  typical_days: number;
  waypoints: RouteWaypoint[];
}

export interface ForecastPoint {
  hour: string;
  wave_m: number;
  wind_kn: number;
  temp_c: number;
}

export interface PortEnvironment {
  port_code: string;
  port_name: string;
  wave_height_m: number;
  wave_period_s: number;
  wind_speed_kn: number;
  wind_direction_deg: number;
  sea_temp_c: number;
  tide_level_m: number;
  visibility_km: number;
  condition: string;
  forecast_24h: ForecastPoint[];
}

export interface EnvironmentPayload {
  is_demo: boolean;
  provider: string;
  last_updated: string;
  ports: Record<string, PortEnvironment>;
}

export interface ContainerItem {
  id: number;
  container_id: string;
  container_type: string;
  quantity: number;
  cargo_category: string;
  weight_tons: number;
  status: string;
  lifecycle_stage: number;
  departure_port: string;
  arrival_port: string;
  eta_utc: string;
  storage_zone: string;
  waiting_hours: number;
  vessel_name: string;
}

export interface AlertItem {
  id: number;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  title: string;
  message: string;
  acknowledged: boolean;
  created_at: string | null;
}

export interface DashboardSummary {
  kpis: {
    total_ships_in_operation: number;
    containers_handled: number;
    port_waiting_time_hours: number;
    port_efficiency_pct: number;
    ais_verified_count: number;
    simulated_count: number;
  };
  ports: PortInfo[];
  vessels: VesselInfo[];
  routes: Record<string, RouteData>;
  environment: EnvironmentPayload;
  notifications: AlertItem[];
}

export interface ScenarioMetrics {
  label: string;
  speed_knots: number;
  arrival_utc: string;
  wait_hours: number;
  sailing_fuel_tons: number;
  waiting_fuel_tons: number;
  total_fuel_tons: number;
  co2_emissions_tons: number;
}

export interface AIPredictionResponse {
  vessel_name: string;
  destination_port: string;
  data_category: string;
  model_name: string;
  confidence_pct: number;
  berth_prediction: {
    available_berths: number;
    occupied_berths: number;
    total_berths: number;
    predicted_congestion_pct: number;
    predicted_wait_hours: number;
    berth_conflict_detected: boolean;
    expected_berth_release_utc: string;
    recommended_entry_slot_utc: string;
  };
  scenario_a_traditional: ScenarioMetrics;
  scenario_b_optimized: ScenarioMetrics;
  savings: {
    fuel_saved_tons: number;
    fuel_saved_pct: number;
    co2_saved_tons: number;
    estimated_cost_saved_usd: number;
  };
  influencing_factors: string[];
  assumptions: string;
}
