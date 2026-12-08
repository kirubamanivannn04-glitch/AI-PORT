from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    auth_provider: str
    is_active: bool

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    admin_portal: bool = False


class RegisterRequest(BaseModel):
    email: EmailStr
    full_name: str
    password: str


class GoogleAuthRequest(BaseModel):
    id_token: Optional[str] = None
    demo_email: Optional[EmailStr] = None
    demo_name: Optional[str] = None


class PasswordResetRequest(BaseModel):
    email: EmailStr


class PasswordResetConfirm(BaseModel):
    token: str
    new_password: str


class UserRoleUpdate(BaseModel):
    role: str
    is_active: Optional[bool] = None


class PortCreate(BaseModel):
    code: str
    name: str
    country: str
    lat: float
    lon: float
    berths_total: int = 12
    berths_occupied: int = 6
    avg_wait_hours: float = 3.5
    efficiency_pct: float = 92.0
    status: str = "operational"


class ContainerCreate(BaseModel):
    container_id: str
    quantity: int = 1
    cargo_category: str
    weight_tons: float
    status: str
    departure_port: str
    arrival_port: str
    eta_utc: str
    storage_zone: str = "Yard A-12"
    waiting_hours: float = 1.5
    vessel_name: str


class ContainerUpdate(BaseModel):
    status: Optional[str] = None
    storage_zone: Optional[str] = None
    waiting_hours: Optional[float] = None


class AlertCreate(BaseModel):
    severity: str = "info"
    category: str = "Operations"
    title: str
    message: str
