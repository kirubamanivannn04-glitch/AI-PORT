from datetime import datetime, timedelta, timezone
from typing import Any
import numpy as np
from sklearn.ensemble import GradientBoostingRegressor


class MaritimeAIEngine:
    """Scikit-learn based berth waiting time, congestion, and fuel optimization engine."""

    def __init__(self):
        self._model = GradientBoostingRegressor(n_estimators=80, max_depth=3, random_state=42)
        self._train_baseline_model()

    def _train_baseline_model(self):
        rng = np.random.default_rng(42)
        n = 600
        berth_util = rng.uniform(0.35, 0.99, n)
        wave_m = rng.uniform(0.4, 4.2, n)
        wind_kn = rng.uniform(5.0, 38.0, n)
        teu_k = rng.uniform(2.0, 18.0, n)

        # Realistic non-linear waiting hours target
        wait_hours = (
            np.maximum(0.0, (berth_util - 0.62) * 28.0)
            + np.maximum(0.0, (wave_m - 2.2) * 3.1)
            + np.maximum(0.0, (wind_kn - 22.0) * 0.25)
            + (teu_k * 0.14)
            + rng.normal(0.0, 0.45, n)
        )
        wait_hours = np.clip(wait_hours, 0.5, 36.0)
        X = np.column_stack([berth_util, wave_m, wind_kn, teu_k])
        self._model.fit(X, wait_hours)

    def predict_berth_and_fuel(
        self,
        vessel_name: str,
        teu_capacity: int,
        planned_speed_kn: float,
        distance_remaining_nm: float,
        berths_total: int,
        berths_occupied: int,
        wave_height_m: float,
        wind_speed_kn: float,
        destination_port_name: str,
    ) -> dict[str, Any]:
        util = min(1.0, max(0.1, berths_occupied / max(berths_total, 1)))
        teu_k = max(1.0, teu_capacity / 1000.0)
        X = np.array([[util, wave_height_m, wind_speed_kn, teu_k]])
        predicted_wait_h = round(float(np.clip(self._model.predict(X)[0], 0.5, 32.0)), 1)

        # Congestion index 0-100
        congestion_pct = round(min(98.0, max(18.0, util * 82.0 + wave_height_m * 5.2)), 1)
        available_berths = max(0, berths_total - berths_occupied)

        # Scenario A: Traditional Operation (sail at planned speed, arrive early, wait at anchorage)
        transit_hours_a = distance_remaining_nm / max(planned_speed_kn, 8.0)
        # Base daily fuel consumption (tons/day) scaled by vessel size & cubic speed law
        base_daily_tons = 32.0 + (teu_k * 3.8)
        weather_penalty = 1.0 + max(0.0, (wave_height_m - 1.2) * 0.08) + max(0.0, (wind_speed_kn - 14.0) * 0.012)
        speed_ratio_a = (planned_speed_kn / 18.0) ** 3
        sailing_fuel_a = (transit_hours_a / 24.0) * base_daily_tons * speed_ratio_a * weather_penalty

        # Auxiliary & holding fuel burned while waiting at anchorage (~0.48 t/hour for large container ship)
        aux_burn_per_hour = 0.28 + teu_k * 0.025
        waiting_fuel_a = predicted_wait_h * aux_burn_per_hour
        total_fuel_a = sailing_fuel_a + waiting_fuel_a

        # Scenario B: AI-Optimized JIT Arrival (adjust speed to absorb waiting window)
        target_total_hours = transit_hours_a + (predicted_wait_h * 0.85)
        optimized_speed_kn = max(11.5, min(planned_speed_kn, distance_remaining_nm / max(target_total_hours, 1.0)))
        transit_hours_b = distance_remaining_nm / optimized_speed_kn
        speed_ratio_b = (optimized_speed_kn / 18.0) ** 3
        sailing_fuel_b = (transit_hours_b / 24.0) * base_daily_tons * speed_ratio_b * weather_penalty
        residual_wait_b = round(predicted_wait_h * 0.15, 1)
        waiting_fuel_b = residual_wait_b * aux_burn_per_hour
        total_fuel_b = sailing_fuel_b + waiting_fuel_b

        fuel_saved_tons = max(0.0, round(total_fuel_a - total_fuel_b, 2))
        co2_factor = 3.114  # IMO standard tons CO2 per ton HFO
        co2_a = round(total_fuel_a * co2_factor, 1)
        co2_b = round(total_fuel_b * co2_factor, 1)
        co2_saved = round(max(0.0, co2_a - co2_b), 1)

        now = datetime.now(timezone.utc)
        eta_a = (now + timedelta(hours=transit_hours_a)).isoformat()
        eta_b = (now + timedelta(hours=transit_hours_b)).isoformat()
        berth_release_eta = (now + timedelta(hours=transit_hours_a + predicted_wait_h)).isoformat()

        factors = []
        if util > 0.78:
            factors.append(f"High berth occupancy ({berths_occupied}/{berths_total} berths occupied)")
        if wave_height_m > 1.8:
            factors.append(f"Elevated swell ({wave_height_m}m) increasing resistance & pilotage buffer")
        if wind_speed_kn > 18.0:
            factors.append(f"Strong winds ({wind_speed_kn} kn) affecting approach")
        if not factors:
            factors.append("Nominal port berth turnover and moderate sea state")

        confidence_pct = round(max(74.0, min(94.5, 92.0 - (wave_height_m * 2.1))), 1)

        return {
            "vessel_name": vessel_name,
            "destination_port": destination_port_name,
            "data_category": "FORECAST / AI MODEL ESTIMATE",
            "model_name": "GradientBoostingRegressor (v1.0 Maritime)",
            "confidence_pct": confidence_pct,
            "berth_prediction": {
                "available_berths": available_berths,
                "occupied_berths": berths_occupied,
                "total_berths": berths_total,
                "predicted_congestion_pct": congestion_pct,
                "predicted_wait_hours": predicted_wait_h,
                "berth_conflict_detected": predicted_wait_h >= 2.5,
                "expected_berth_release_utc": berth_release_eta,
                "recommended_entry_slot_utc": eta_b,
            },
            "scenario_a_traditional": {
                "label": "Scenario A — Traditional Operation",
                "speed_knots": round(planned_speed_kn, 1),
                "arrival_utc": eta_a,
                "wait_hours": predicted_wait_h,
                "sailing_fuel_tons": round(sailing_fuel_a, 2),
                "waiting_fuel_tons": round(waiting_fuel_a, 2),
                "total_fuel_tons": round(total_fuel_a, 2),
                "co2_emissions_tons": co2_a,
            },
            "scenario_b_optimized": {
                "label": "Scenario B — AI-Optimized JIT Arrival",
                "speed_knots": round(optimized_speed_kn, 1),
                "arrival_utc": eta_b,
                "wait_hours": residual_wait_b,
                "sailing_fuel_tons": round(sailing_fuel_b, 2),
                "waiting_fuel_tons": round(waiting_fuel_b, 2),
                "total_fuel_tons": round(total_fuel_b, 2),
                "co2_emissions_tons": co2_b,
            },
            "savings": {
                "fuel_saved_tons": fuel_saved_tons,
                "fuel_saved_pct": round((fuel_saved_tons / max(total_fuel_a, 0.1)) * 100, 1),
                "co2_saved_tons": co2_saved,
                "estimated_cost_saved_usd": round(fuel_saved_tons * 620.0, 0),
            },
            "influencing_factors": factors,
            "assumptions": "Estimates use Admiralty cubic speed-power law, IMO 3.114 tCO2/tHFO factor, and illustrative berth queue modeling.",
        }


ai_engine = MaritimeAIEngine()
