from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "PORT PULSE"
    database_url: str = "sqlite:///./port_pulse.db"
    jwt_secret: str = "port-pulse-maritime-digital-twin-dev-secret-2026"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720
    google_client_id: str = ""
    ais_api_key: str = ""
    admin_allowlist_emails: str = "admin@portpulse.io"

    class Config:
        env_file = ".env"


settings = Settings()
