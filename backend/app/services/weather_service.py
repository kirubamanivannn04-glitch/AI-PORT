from datetime import datetime, timezone
import time
from typing import Any
import httpx

PORT_COORDS = {
    "INMAA": {"name": "Chennai Port", "lat": 13.0844, "lon": 80.2899},
    "INCUD": {"name": "Cuddalore Port", "lat": 11.7167, "lon": 79.7667},
    "SGSIN": {"name": "Port of Singapore", "lat": 1.2644, "lon": 103.8220},
    "USLAX": {"name": "Port of Los Angeles", "lat": 33.7405, "lon": -118.2719},
}

_CACHE: dict[str, Any] = {"timestamp": 0.0, "data": None}
CACHE_TTL_SECONDS = 300


def _demo_environment() -> dict[str, Any]:
    now_iso = datetime.now(timezone.utc).isoformat()
    return {
        "is_demo": True,
        "provider": "DEMO MODE (Simulated Maritime Telemetry)",
        "last_updated": now_iso,
        "ports": {
            "INMAA": {
                "port_code": "INMAA",
                "port_name": "Chennai Port",
                "wave_height_m": 1.45,
                "wave_period_s": 7.2,
                "wind_speed_kn": 14.2,
                "wind_direction_deg": 68,
                "sea_temp_c": 28.4,
                "tide_level_m": 1.12,
                "visibility_km": 14.5,
                "condition": "Partly Cloudy / Moderate Swell",
                "forecast_24h": [
                    {"hour": "+4h", "wave_m": 1.5, "wind_kn": 15.0, "temp_c": 28.2},
                    {"hour": "+8h", "wave_m": 1.6, "wind_kn": 16.2, "temp_c": 27.9},
                    {"hour": "+12h", "wave_m": 1.4, "wind_kn": 13.8, "temp_c": 27.6},
                    {"hour": "+18h", "wave_m": 1.3, "wind_kn": 12.5, "temp_c": 28.5},
                    {"hour": "+24h", "wave_m": 1.4, "wind_kn": 14.0, "temp_c": 28.8},
                ],
            },
            "INCUD": {
                "port_code": "INCUD",
                "port_name": "Cuddalore Port",
                "wave_height_m": 1.25,
                "wave_period_s": 6.8,
                "wind_speed_kn": 12.6,
                "wind_direction_deg": 74,
                "sea_temp_c": 28.7,
                "tide_level_m": 0.94,
                "visibility_km": 16.0,
                "condition": "Clear Horizon / Calm Swell",
                "forecast_24h": [
                    {"hour": "+4h", "wave_m": 1.3, "wind_kn": 13.0, "temp_c": 28.5},
                    {"hour": "+8h", "wave_m": 1.4, "wind_kn": 14.1, "temp_c": 28.1},
                    {"hour": "+12h", "wave_m": 1.2, "wind_kn": 11.9, "temp_c": 27.8},
                    {"hour": "+18h", "wave_m": 1.1, "wind_kn": 11.2, "temp_c": 28.4},
                    {"hour": "+24h", "wave_m": 1.2, "wind_kn": 12.4, "temp_c": 28.9},
                ],
            },
            "SGSIN": {
                "port_code": "SGSIN",
                "port_name": "Port of Singapore",
                "wave_height_m": 0.85,
                "wave_period_s": 5.4,
                "wind_speed_kn": 9.8,
                "wind_direction_deg": 142,
                "sea_temp_c": 29.3,
                "tide_level_m": 1.48,
                "visibility_km": 18.0,
                "condition": "Tropical Breeze / Light Chop",
                "forecast_24h": [
                    {"hour": "+4h", "wave_m": 0.9, "wind_kn": 10.2, "temp_c": 29.1},
                    {"hour": "+8h", "wave_m": 0.8, "wind_kn": 9.5, "temp_c": 28.8},
                    {"hour": "+12h", "wave_m": 0.9, "wind_kn": 10.8, "temp_c": 28.6},
                    {"hour": "+18h", "wave_m": 1.0, "wind_kn": 11.4, "temp_c": 29.2},
                    {"hour": "+24h", "wave_m": 0.8, "wind_kn": 9.6, "temp_c": 29.5},
                ],
            },
            "USLAX": {
                "port_code": "USLAX",
                "port_name": "Port of Los Angeles",
                "wave_height_m": 1.85,
                "wave_period_s": 9.1,
                "wind_speed_kn": 15.8,
                "wind_direction_deg": 275,
                "sea_temp_c": 17.4,
                "tide_level_m": 1.64,
                "visibility_km": 14.0,
                "condition": "Pacific Swell / Moderate Breeze",
                "forecast_24h": [
                    {"hour": "+4h", "wave_m": 1.9, "wind_kn": 16.2, "temp_c": 17.2},
                    {"hour": "+8h", "wave_m": 2.0, "wind_kn": 17.1, "temp_c": 16.9},
                    {"hour": "+12h", "wave_m": 1.7, "wind_kn": 14.8, "temp_c": 16.7},
                    {"hour": "+18h", "wave_m": 1.6, "wind_kn": 13.9, "temp_c": 17.3},
                    {"hour": "+24h", "wave_m": 1.7, "wind_kn": 14.5, "temp_c": 17.6},
                ],
            },
        },
    }


async def fetch_environmental_intelligence() -> dict[str, Any]:
    now = time.time()
    if _CACHE["data"] and (now - _CACHE["timestamp"]) < CACHE_TTL_SECONDS:
        return _CACHE["data"]

    ports_result: dict[str, Any] = {}
    try:
        async with httpx.AsyncClient(timeout=4.5) as client:
            for code, meta in PORT_COORDS.items():
                marine_url = "https://marine-api.open-meteo.com/v1/marine"
                weather_url = "https://api.open-meteo.com/v1/forecast"

                m_resp = await client.get(
                    marine_url,
                    params={
                        "latitude": meta["lat"],
                        "longitude": meta["lon"],
                        "current": "wave_height,wave_period,sea_surface_temperature",
                        "hourly": "wave_height",
                        "forecast_days": 2,
                    },
                )
                w_resp = await client.get(
                    weather_url,
                    params={
                        "latitude": meta["lat"],
                        "longitude": meta["lon"],
                        "current": "temperature_2m,wind_speed_10m,wind_direction_10m,visibility",
                        "hourly": "wind_speed_10m,temperature_2m",
                        "wind_speed_unit": "kn",
                        "forecast_days": 2,
                    },
                )
                if m_resp.status_code != 200 or w_resp.status_code != 200:
                    raise RuntimeError("Open-Meteo returned non-200")

                m_json = m_resp.json()
                w_json = w_resp.json()
                m_cur = m_json.get("current", {})
                w_cur = w_json.get("current", {})
                m_hourly = m_json.get("hourly", {}).get("wave_height", [])
                w_hourly_wind = w_json.get("hourly", {}).get("wind_speed_10m", [])
                w_hourly_temp = w_json.get("hourly", {}).get("temperature_2m", [])

                wave_h = float(m_cur.get("wave_height") or 1.2)
                wave_p = float(m_cur.get("wave_period") or 6.5)
                sea_temp = float(m_cur.get("sea_surface_temperature") or w_cur.get("temperature_2m") or 26.5)
                wind_kn = float(w_cur.get("wind_speed_10m") or 12.0)
                wind_dir = int(w_cur.get("wind_direction_10m") or 90)
                vis_m = float(w_cur.get("visibility") or 15000.0)

                forecast = []
                for idx, label in [(4, "+4h"), (8, "+8h"), (12, "+12h"), (18, "+18h"), (24, "+24h")]:
                    forecast.append(
                        {
                            "hour": label,
                            "wave_m": round(float(m_hourly[idx]) if idx < len(m_hourly) and m_hourly[idx] is not None else wave_h, 2),
                            "wind_kn": round(float(w_hourly_wind[idx]) if idx < len(w_hourly_wind) and w_hourly_wind[idx] is not None else wind_kn, 1),
                            "temp_c": round(float(w_hourly_temp[idx]) if idx < len(w_hourly_temp) and w_hourly_temp[idx] is not None else sea_temp, 1),
                        }
                    )

                ports_result[code] = {
                    "port_code": code,
                    "port_name": meta["name"],
                    "wave_height_m": round(wave_h, 2),
                    "wave_period_s": round(wave_p, 1),
                    "wind_speed_kn": round(wind_kn, 1),
                    "wind_direction_deg": wind_dir,
                    "sea_temp_c": round(sea_temp, 1),
                    "tide_level_m": round(0.8 + (wave_h * 0.35), 2),
                    "visibility_km": round(vis_m / 1000.0, 1),
                    "condition": "High Swell Advisory" if wave_h > 2.0 else "Navigable Maritime Conditions",
                    "forecast_24h": forecast,
                }

        payload = {
            "is_demo": False,
            "provider": "Open-Meteo Marine & Weather API",
            "last_updated": datetime.now(timezone.utc).isoformat(),
            "ports": ports_result,
        }
        _CACHE["timestamp"] = now
        _CACHE["data"] = payload
        return payload
    except Exception:
        fallback = _demo_environment()
        _CACHE["timestamp"] = now
        _CACHE["data"] = fallback
        return fallback
