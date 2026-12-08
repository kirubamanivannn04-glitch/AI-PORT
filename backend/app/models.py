from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=True)
    role = Column(String(50), default="operator", nullable=False)  # operator | analyst | admin
    auth_provider = Column(String(50), default="local", nullable=False)  # local | google
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), index=True, nullable=False)
    token = Column(String(128), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, default=False, nullable=False)


class Port(Base):
    __tablename__ = "ports"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(16), unique=True, index=True, nullable=False)
    name = Column(String(128), nullable=False)
    country = Column(String(64), nullable=False)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    berths_total = Column(Integer, default=12)
    berths_occupied = Column(Integer, default=8)
    avg_wait_hours = Column(Float, default=4.2)
    efficiency_pct = Column(Float, default=91.4)
    status = Column(String(32), default="operational")


class Vessel(Base):
    __tablename__ = "vessels"

    id = Column(Integer, primary_key=True, index=True)
    imo = Column(String(32), unique=True, index=True, nullable=False)
    mmsi = Column(String(32), nullable=False)
    name = Column(String(128), nullable=False)
    vessel_type = Column(String(64), default="Container Ship")
    flag = Column(String(64), default="India")
    route_code = Column(String(32), nullable=False)  # ROUTE_A | ROUTE_B | REGIONAL
    origin_port = Column(String(64), nullable=False)
    destination_port = Column(String(64), nullable=False)
    lat = Column(Float, nullable=False)
    lon = Column(Float, nullable=False)
    heading = Column(Float, default=90.0)
    speed_knots = Column(Float, default=18.4)
    progress_pct = Column(Float, default=0.0)
    eta_utc = Column(String(64), nullable=False)
    status = Column(String(32), default="Underway")
    is_ais_verified = Column(Boolean, default=False, nullable=False)
    source_label = Column(String(64), default="SIMULATED DIGITAL TWIN")
    teu_capacity = Column(Integer, default=8500)


class ContainerRecord(Base):
    __tablename__ = "containers"

    id = Column(Integer, primary_key=True, index=True)
    container_id = Column(String(32), unique=True, index=True, nullable=False)
    container_type = Column(String(48), default="40ft High Cube")
    quantity = Column(Integer, default=1)
    cargo_category = Column(String(64), nullable=False)
    weight_tons = Column(Float, nullable=False)
    status = Column(String(48), nullable=False)
    lifecycle_stage = Column(Integer, default=6)  # 1..10
    departure_port = Column(String(64), nullable=False)
    arrival_port = Column(String(64), nullable=False)
    eta_utc = Column(String(64), nullable=False)
    storage_zone = Column(String(64), default="Yard A-12")
    waiting_hours = Column(Float, default=2.5)
    vessel_name = Column(String(128), nullable=False)


class AlertNotification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    severity = Column(String(24), default="info")  # info | warning | critical
    category = Column(String(48), default="Operations")
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    acknowledged = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)
