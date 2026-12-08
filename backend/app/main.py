import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from .database import Base, SessionLocal, engine
from .routers import admin_router, auth_router, operations_router
from .seed import seed_database
from .services.openwaters_ais import openwaters_ais
from .services.simulation import manager, simulation_loop


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

    sim_task = asyncio.create_task(simulation_loop())
    ais_task = asyncio.create_task(openwaters_ais.run())
    yield
    sim_task.cancel()
    ais_task.cancel()


app = FastAPI(
    title="PORT PULSE — Real-Time Maritime Digital Twin API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(operations_router.router)
app.include_router(admin_router.router)


@app.get("/")
def root():
    return {
        "service": "PORT PULSE — Real-Time Maritime Digital Twin API",
        "status": "running",
        "frontend_url": "http://127.0.0.1:5176/",
        "docs_url": "/docs",
        "health_url": "/api/health",
    }


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "PORT PULSE"}


@app.websocket("/ws/telemetry")
async def websocket_telemetry(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
