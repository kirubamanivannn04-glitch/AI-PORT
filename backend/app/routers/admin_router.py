from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..auth import require_admin
from ..database import get_db
from ..models import AlertNotification, ContainerRecord, Port, User, Vessel
from ..schemas import (
    AlertCreate,
    ContainerCreate,
    ContainerUpdate,
    PortCreate,
    UserOut,
    UserRoleUpdate,
)

router = APIRouter(prefix="/api/admin", tags=["Admin Control"])


@router.get("/users", response_model=list[UserOut])
def admin_list_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    return db.query(User).order_by(User.id.asc()).all()


@router.patch("/users/{user_id}", response_model=UserOut)
def admin_update_user(
    user_id: int,
    payload: UserRoleUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.role not in {"operator", "analyst", "admin"}:
        raise HTTPException(status_code=400, detail="Invalid role")
    user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return user


@router.post("/ports")
def admin_create_port(
    payload: PortCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    if db.query(Port).filter(Port.code == payload.code.upper()).first():
        raise HTTPException(status_code=400, detail="Port code already exists")
    port = Port(
        code=payload.code.upper(),
        name=payload.name,
        country=payload.country,
        lat=payload.lat,
        lon=payload.lon,
        berths_total=payload.berths_total,
        berths_occupied=payload.berths_occupied,
        avg_wait_hours=payload.avg_wait_hours,
        efficiency_pct=payload.efficiency_pct,
        status=payload.status,
    )
    db.add(port)
    db.commit()
    db.refresh(port)
    return port


@router.delete("/ports/{port_id}")
def admin_delete_port(
    port_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    port = db.query(Port).filter(Port.id == port_id).first()
    if not port:
        raise HTTPException(status_code=404, detail="Port not found")
    db.delete(port)
    db.commit()
    return {"deleted": port_id}


@router.post("/containers")
def admin_create_container(
    payload: ContainerCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    if db.query(ContainerRecord).filter(ContainerRecord.container_id == payload.container_id).first():
        raise HTTPException(status_code=400, detail="Container ID already exists")
    record = ContainerRecord(**payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.patch("/containers/{record_id}")
def admin_update_container(
    record_id: int,
    payload: ContainerUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    record = db.query(ContainerRecord).filter(ContainerRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Container record not found")
    if payload.status is not None:
        record.status = payload.status
    if payload.storage_zone is not None:
        record.storage_zone = payload.storage_zone
    if payload.waiting_hours is not None:
        record.waiting_hours = payload.waiting_hours
    db.commit()
    db.refresh(record)
    return record


@router.post("/notifications")
def admin_create_notification(
    payload: AlertCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    alert = AlertNotification(**payload.model_dump())
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


@router.get("/analytics")
def admin_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    ports = db.query(Port).all()
    vessels = db.query(Vessel).all()
    containers = db.query(ContainerRecord).all()
    users = db.query(User).all()

    by_status: dict[str, int] = {}
    for c in containers:
        by_status[c.status] = by_status.get(c.status, 0) + c.quantity

    return {
        "fleet_teu_capacity": sum(v.teu_capacity for v in vessels),
        "active_users": sum(1 for u in users if u.is_active),
        "total_users": len(users),
        "container_volume_by_status": by_status,
        "port_utilization": [
            {
                "code": p.code,
                "name": p.name,
                "utilization_pct": round((p.berths_occupied / max(p.berths_total, 1)) * 100, 1),
                "efficiency_pct": p.efficiency_pct,
                "avg_wait_hours": p.avg_wait_hours,
            }
            for p in ports
        ],
    }


@router.get("/reports/export")
def admin_export_report(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    ports = db.query(Port).all()
    vessels = db.query(Vessel).all()
    containers = db.query(ContainerRecord).all()
    return {
        "report_title": "PORT PULSE Operational & AI Optimization Snapshot",
        "ports_count": len(ports),
        "vessels_count": len(vessels),
        "containers_count": len(containers),
        "ports": [{"code": p.code, "name": p.name, "efficiency_pct": p.efficiency_pct, "avg_wait_hours": p.avg_wait_hours} for p in ports],
        "vessels": [{"name": v.name, "imo": v.imo, "route_code": v.route_code, "progress_pct": v.progress_pct, "source": v.source_label} for v in vessels],
    }
