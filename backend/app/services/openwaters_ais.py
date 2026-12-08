import asyncio
from datetime import datetime, timezone
import json
from typing import Any, Dict
import httpx
import websockets
from ..config import settings

OPENWATERS_SNAPSHOT_URL = "https://ais.openwaters.io/v1/vessels"
OPENWATERS_WS_URL = "wss://ais.openwaters.io/v1/stream"
# Bay of Bengal / Chennai region: minLat=8, minLon=76, maxLat=20, maxLon=88
BAY_OF_BENGAL_BBOX_STR = "8,76,20,88"
BAY_OF_BENGAL_BBOX_LIST = [8, 76, 20, 88]
BAY_OF_BENGAL_WS_BBOX = [8, 76, 20, 88]


class OpenWatersAISClient:
    def __init__(self):
        self.connected: bool = False
        self.status_text: str = "Initializing Open Waters AIS..."
        self.last_updated: str | None = None
        self.snapshot_checked_at: str | None = None
        self.last_error: str | None = None
        self.live_vessels: Dict[str, dict[str, Any]] = {}

    def get_status(self) -> dict[str, Any]:
        return {
            "live_ais_connected": self.connected,
            "provider": "Open Waters AIS (ais.openwaters.io)",
            "area": "Bay of Bengal (8°N–20°N, 76°E–88°E)",
            "status_text": self.status_text,
            "last_updated": self.last_updated,
            "snapshot_checked_at": self.snapshot_checked_at,
            "last_error": self.last_error,
            "live_vessel_count": len(self.live_vessels),
            "live_camera_configured": False,
            "camera_status": "No authorized live harbour camera stream configured.",
        }

    def get_live_vessels(self) -> list[dict[str, Any]]:
        return list(self.live_vessels.values())

    def _ingest_feature_or_obj(self, obj: dict[str, Any]):
        if obj.get("type") == "FeatureCollection":
            for feat in obj.get("features", []):
                if isinstance(feat, dict):
                    self._ingest_feature_or_obj(feat)
            return

        if obj.get("type") == "Feature":
            geom = obj.get("geometry") or {}
            coords = geom.get("coordinates") or []
            props = obj.get("properties") or {}
            if len(coords) < 2:
                return
            lon, lat = coords[0], coords[1]
            mmsi = str(props.get("mmsi") or props.get("MMSI") or obj.get("id") or "").strip()
            name = str(props.get("name") or props.get("shipName") or f"VESSEL-{mmsi}").strip()
            sog = float(props.get("sog") or props.get("speed") or 0.0)
            cog = float(props.get("cog") or props.get("heading") or 0.0)
            dest = str(props.get("destination") or "Chennai Port (INMAA)")
            imo = str(props.get("imo") or "N/A")
            vtype = str(props.get("ship_type") or props.get("shipType") or "AIS Live Vessel")
        else:
            pos = obj.get("Message", {}).get("PositionReport", {})
            meta = obj.get("MetaData", {})
            mmsi = str(obj.get("mmsi") or obj.get("MMSI") or meta.get("MMSI") or "").strip()
            lat = obj.get("lat") or obj.get("latitude") or pos.get("Latitude") or meta.get("latitude")
            lon = obj.get("lon") or obj.get("longitude") or pos.get("Longitude") or meta.get("longitude")
            if lat is None or lon is None:
                return
            name = str(obj.get("name") or obj.get("shipName") or meta.get("ShipName") or f"VESSEL-{mmsi}").strip()
            sog = float(obj.get("sog") or obj.get("speed") or pos.get("Sog") or 0.0)
            cog = float(obj.get("cog") or obj.get("heading") or pos.get("Cog") or pos.get("TrueHeading") or 0.0)
            dest = str(obj.get("destination") or "Chennai Port (INMAA)")
            imo = str(obj.get("imo") or "N/A")
            vtype = str(obj.get("shipType") or "AIS Live Vessel")

        if not mmsi:
            return
        if cog >= 360:
            cog = cog % 360

        now_iso = str(obj.get("properties", {}).get("seen") or datetime.now(timezone.utc).isoformat())
        self.last_updated = datetime.now(timezone.utc).isoformat()
        self.live_vessels[mmsi] = {
            "id": 10000 + (abs(hash(mmsi)) % 90000),
            "imo": imo,
            "mmsi": mmsi,
            "name": name,
            "vessel_type": vtype,
            "flag": str(obj.get("properties", {}).get("flag") or "AIS Live"),
            "route_code": "BAY_OF_BENGAL_AIS",
            "origin_port": str(obj.get("properties", {}).get("station") or "Open Waters AIS"),
            "destination_port": dest,
            "lat": round(float(lat), 5),
            "lon": round(float(lon), 5),
            "heading": round(cog, 1),
            "speed_knots": round(sog, 1),
            "progress_pct": 50.0,
            "eta_utc": now_iso,
            "status": "AIS Live",
            "is_ais_verified": True,
            "source_label": "OPEN WATERS LIVE AIS",
            "teu_capacity": 6500,
        }

    async def fetch_snapshot(self):
        api_key = settings.ais_api_key.strip()
        headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(
                    OPENWATERS_SNAPSHOT_URL,
                    params={"bbox": BAY_OF_BENGAL_BBOX_STR},
                    headers=headers,
                )
                self.snapshot_checked_at = datetime.now(timezone.utc).isoformat()
                if resp.status_code == 200 and resp.content:
                    data = resp.json()
                    self._ingest_feature_or_obj(data)
                    self.last_error = None
                else:
                    self.last_error = f"Snapshot HTTP {resp.status_code}"
        except Exception as exc:
            self.snapshot_checked_at = datetime.now(timezone.utc).isoformat()
            self.last_error = str(exc) or "Snapshot fetch error"

    async def _snapshot_poller(self):
        while True:
            await self.fetch_snapshot()
            await asyncio.sleep(30)

    async def run(self):
        asyncio.create_task(self._snapshot_poller())
        backoff = 5
        while True:
            try:
                api_key = settings.ais_api_key.strip()
                headers = {"Authorization": f"Bearer {api_key}"} if api_key else None
                ws_url = f"{OPENWATERS_WS_URL}?apiKey={api_key}" if api_key else OPENWATERS_WS_URL

                async with websockets.connect(
                    ws_url,
                    additional_headers=headers,
                    open_timeout=8,
                    close_timeout=4,
                ) as ws:
                    self.connected = True
                    self.last_error = None
                    mode_label = "Authenticated API Key" if api_key else "Anonymous"
                    self.status_text = f"Connected ({mode_label}) — Subscribed to Bay of Bengal [8,76,20,88]"
                    self.last_updated = datetime.now(timezone.utc).isoformat()

                    sub_msg: dict[str, Any] = {
                        "type": "subscribe",
                        "snapshot": True,
                        "bbox": BAY_OF_BENGAL_WS_BBOX,
                        "bounding_boxes": [[[8, 76], [20, 88]]],
                    }
                    if api_key:
                        sub_msg["apiKey"] = api_key
                    await ws.send(json.dumps(sub_msg))
                    backoff = 5

                    async for message in ws:
                        if isinstance(message, str):
                            try:
                                parsed = json.loads(message)
                                if isinstance(parsed, dict):
                                    self._ingest_feature_or_obj(parsed)
                            except Exception:
                                pass
            except Exception as exc:
                self.connected = False
                self.last_error = str(exc) or "Connection failed"
                self.status_text = f"Disconnected ({self.last_error})"
            await asyncio.sleep(backoff)
            backoff = min(60, backoff * 2)


openwaters_ais = OpenWatersAISClient()
