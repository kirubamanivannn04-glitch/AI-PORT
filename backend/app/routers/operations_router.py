from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..auth import get_current_user
from ..config import settings
from ..database import get_db
from ..models import AlertNotification, ContainerRecord, Port, User, Vessel
from ..services.ai_engine import ai_engine
from ..services.openwaters_ais import openwaters_ais
from ..services.routes_data import ROUTE_METADATA, ROUTE_WAYPOINTS, build_pair_route
from ..services.weather_service import fetch_environmental_intelligence

router = APIRouter(prefix="/api", tags=["Maritime Operations"])


@router.get("/dashboard/summary")
async def get_dashboard_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ports = db.query(Port).all()
    vessels = db.query(Vessel).all()
    containers = db.query(ContainerRecord).all()
    alerts = (
        db.query(AlertNotification)
        .order_by(AlertNotification.created_at.desc())
        .limit(12)
        .all()
    )
    env = await fetch_environmental_intelligence()

    total_containers = sum(c.quantity for c in containers)
    avg_wait = round(sum(p.avg_wait_hours for p in ports) / max(len(ports), 1), 1)
    avg_efficiency = round(sum(p.efficiency_pct for p in ports) / max(len(ports), 1), 1)

    live_ais = openwaters_ais.get_live_vessels()
    sim_vessels = [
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
    all_vessels = live_ais + sim_vessels

    return {
        "kpis": {
            "total_ships_in_operation": len(all_vessels),
            "containers_handled": total_containers,
            "port_waiting_time_hours": avg_wait,
            "port_efficiency_pct": avg_efficiency,
            "ais_verified_count": len(live_ais),
            "simulated_count": len(sim_vessels),
        },
        "ports": [
            {
                "id": p.id,
                "code": p.code,
                "name": p.name,
                "country": p.country,
                "lat": p.lat,
                "lon": p.lon,
                "berths_total": p.berths_total,
                "berths_occupied": p.berths_occupied,
                "avg_wait_hours": p.avg_wait_hours,
                "efficiency_pct": p.efficiency_pct,
                "status": p.status,
            }
            for p in ports
        ],
        "vessels": all_vessels,
        "routes": {
            code: {
                **meta,
                "waypoints": [{"lat": lat, "lon": lon} for lat, lon in ROUTE_WAYPOINTS[code]],
            }
            for code, meta in ROUTE_METADATA.items()
        },
        "environment": env,
        "notifications": [
            {
                "id": a.id,
                "severity": a.severity,
                "category": a.category,
                "title": a.title,
                "message": a.message,
                "acknowledged": a.acknowledged,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in alerts
        ],
    }


@router.get("/containers")
def list_containers(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    rows = db.query(ContainerRecord).order_by(ContainerRecord.id.desc()).all()
    return [
        {
            "id": r.id,
            "container_id": r.container_id,
            "container_type": r.container_type,
            "quantity": r.quantity,
            "cargo_category": r.cargo_category,
            "weight_tons": r.weight_tons,
            "status": r.status,
            "lifecycle_stage": r.lifecycle_stage,
            "departure_port": r.departure_port,
            "arrival_port": r.arrival_port,
            "eta_utc": r.eta_utc,
            "storage_zone": r.storage_zone,
            "waiting_hours": r.waiting_hours,
            "vessel_name": r.vessel_name,
        }
        for r in rows
    ]


@router.get("/ai/predict")
async def predict_berth_and_fuel(
    vessel_id: int | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    vessels = db.query(Vessel).all()
    if not vessels:
        raise HTTPException(status_code=404, detail="No vessels available")
    vessel = next((v for v in vessels if v.id == vessel_id), vessels[0]) if vessel_id else vessels[0]

    # Match destination port
    ports = db.query(Port).all()
    dest_port = next(
        (p for p in ports if p.code in vessel.destination_port or p.name in vessel.destination_port),
        ports[0],
    )
    env = await fetch_environmental_intelligence()
    port_env = env["ports"].get(dest_port.code) or next(iter(env["ports"].values()))

    route_meta = ROUTE_METADATA.get(vessel.route_code, ROUTE_METADATA["ROUTE_A"])
    total_nm = route_meta["distance_nm"]
    remaining_nm = round(total_nm * max(0.05, (100.0 - vessel.progress_pct) / 100.0), 1)

    return ai_engine.predict_berth_and_fuel(
        vessel_name=vessel.name,
        teu_capacity=vessel.teu_capacity,
        planned_speed_kn=vessel.speed_knots,
        distance_remaining_nm=remaining_nm,
        berths_total=dest_port.berths_total,
        berths_occupied=dest_port.berths_occupied,
        wave_height_m=port_env["wave_height_m"],
        wind_speed_kn=port_env["wind_speed_kn"],
        destination_port_name=f"{dest_port.name} ({dest_port.code})",
    )


class RouteSimRequest(BaseModel):
    origin_code: str
    destination_code: str
    vessel_id: int
    departure_datetime: str


@router.post("/routes/simulate")
async def simulate_custom_route(
    payload: RouteSimRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    vessel = db.query(Vessel).filter(Vessel.id == payload.vessel_id).first()
    dest_port = db.query(Port).filter(Port.code == payload.destination_code).first()
    origin_port = db.query(Port).filter(Port.code == payload.origin_code).first()
    if not vessel or not dest_port or not origin_port:
        raise HTTPException(status_code=404, detail="Origin, destination, or vessel not found")

    pair = build_pair_route(payload.origin_code, payload.destination_code)
    distance_nm = pair["distance_nm"]
    env = await fetch_environmental_intelligence()
    dest_env = env["ports"].get(dest_port.code) or next(iter(env["ports"].values()))

    prediction = ai_engine.predict_berth_and_fuel(
        vessel_name=vessel.name,
        teu_capacity=vessel.teu_capacity,
        planned_speed_kn=vessel.speed_knots,
        distance_remaining_nm=distance_nm,
        berths_total=dest_port.berths_total,
        berths_occupied=dest_port.berths_occupied,
        wave_height_m=dest_env["wave_height_m"],
        wind_speed_kn=dest_env["wind_speed_kn"],
        destination_port_name=f"{dest_port.name} ({dest_port.code})",
    )
    return {
        "route_code": pair["code"],
        "origin": origin_port.name,
        "destination": dest_port.name,
        "distance_nm": distance_nm,
        "waypoints": pair["waypoints"],
        "departure_datetime": payload.departure_datetime,
        "environment": dest_env,
        "prediction": prediction,
    }


@router.get("/environment/public")
async def get_public_environment():
    return await fetch_environmental_intelligence()


@router.get("/environment")
async def get_environment(current_user: User = Depends(get_current_user)):
    return await fetch_environmental_intelligence()


@router.get("/ais/status")
def get_ais_status(current_user: User = Depends(get_current_user)):
    return openwaters_ais.get_status()


@router.post("/notifications/{alert_id}/acknowledge")
def acknowledge_notification(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    alert = db.query(AlertNotification).filter(AlertNotification.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Notification not found")
    alert.acknowledged = True
    db.commit()
    return {"status": "acknowledged", "id": alert_id}
