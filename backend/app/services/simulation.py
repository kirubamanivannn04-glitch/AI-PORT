import asyncio
from datetime import datetime, timezone
from typing import Set
from fastapi import WebSocket
from sqlalchemy.orm import Session

from ..database import SessionLocal
from ..models import Vessel
from .openwaters_ais import openwaters_ais
from .routes_data import interpolate_route
from .weather_service import fetch_environmental_intelligence


class ConnectionManager:
    def __init__(self):
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.discard(websocket)

    async def broadcast(self, message: dict):
        stale = []
        for connection in list(self.active_connections):
            try:
                await connection.send_json(message)
            except Exception:
                stale.append(connection)
        for conn in stale:
            self.disconnect(conn)


manager = ConnectionManager()


def advance_vessels(db: Session):
    vessels = db.query(Vessel).all()
    for v in vessels:
        # Advance smoothly; regional & long-haul routes advance at proportional rates
        step = 0.25 if v.route_code == "ROUTE_A" else (0.12 if v.route_code == "ROUTE_B" else 0.30)
        new_progress = (v.progress_pct + step) % 100.0
        lat, lon, heading = interpolate_route(v.route_code, new_progress)
        v.progress_pct = round(new_progress, 2)
        v.lat = lat
        v.lon = lon
        v.heading = heading
    db.commit()
    live_ais = openwaters_ais.get_live_vessels()
    simulated = [
        {
            "id": v.id,
            "imo": v.imo,
            "mmsi": v.mmsi,
            "name": v.name,
            "vessel_type": v.vessel_type,
            "flag": v.flag,
            "route_code": v.route_code,
            "origin_port": v.origin_port,
            "destination_port": v.destination_port,
            "lat": v.lat,
            "lon": v.lon,
            "heading": v.heading,
            "speed_knots": v.speed_knots,
            "progress_pct": v.progress_pct,
            "eta_utc": v.eta_utc,
            "status": v.status,
            "is_ais_verified": False,
            "source_label": "SIMULATED DIGITAL TWIN",
            "teu_capacity": v.teu_capacity,
        }
        for v in vessels
    ]
    return live_ais + simulated


async def simulation_loop():
    while True:
        try:
            db = SessionLocal()
            try:
                vessels_payload = advance_vessels(db)
            finally:
                db.close()

            if manager.active_connections:
                env = await fetch_environmental_intelligence()
                await manager.broadcast(
                    {
                        "type": "telemetry_tick",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "vessels": vessels_payload,
                        "environment": env,
                        "ais_status": openwaters_ais.get_status(),
                    }
                )
        except Exception:
            pass
        await asyncio.sleep(1.5)
