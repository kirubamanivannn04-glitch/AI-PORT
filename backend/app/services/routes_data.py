import math
from typing import List, Tuple

# Real-world maritime waypoints [lat, lon]
ROUTE_WAYPOINTS: dict[str, List[Tuple[float, float]]] = {
    "ROUTE_A": [
        (13.0844, 80.2899),   # Chennai Port, India
        (11.8500, 84.5000),   # Bay of Bengal
        (9.6000, 90.2000),    # Andaman Sea West
        (6.8000, 95.8000),    # North Sumatra Approach
        (4.1500, 99.6000),    # Strait of Malacca North
        (2.1000, 102.1000),   # Strait of Malacca South
        (1.2644, 103.8220),   # Port of Singapore
    ],
    "ROUTE_B": [
        (11.7167, 79.7667),   # Cuddalore Port, India
        (8.9000, 88.0000),    # Bay of Bengal
        (5.5000, 97.5000),    # Strait of Malacca Entrance
        (1.2644, 103.8220),   # Singapore Strait
        (10.5000, 114.0000),  # South China Sea
        (22.0000, 126.0000),  # Philippine Sea
        (34.5000, 145.0000),  # North Pacific West
        (39.0000, 178.0000),  # Mid-Pacific Crossing
        (37.5000, -148.0000), # Eastern Pacific
        (34.2000, -124.5000), # California Approach
        (33.7405, -118.2719), # Port of Los Angeles, USA
    ],
    "REGIONAL": [
        (1.2644, 103.8220),   # Singapore
        (5.4000, 98.2000),    # Malacca North
        (9.2000, 88.5000),    # Bay of Bengal
        (13.0844, 80.2899),   # Chennai Port
    ],
}

ROUTE_METADATA = {
    "ROUTE_A": {
        "code": "ROUTE_A",
        "name": "Chennai Port → Singapore Port",
        "origin": {"code": "INMAA", "name": "Chennai Port", "country": "India", "lat": 13.0844, "lon": 80.2899},
        "destination": {"code": "SGSIN", "name": "Port of Singapore", "country": "Singapore", "lat": 1.2644, "lon": 103.8220},
        "distance_nm": 1590,
        "typical_days": 4.2,
    },
    "ROUTE_B": {
        "code": "ROUTE_B",
        "name": "Cuddalore Port → Port of Los Angeles, USA",
        "origin": {"code": "INCUD", "name": "Cuddalore Port", "country": "India", "lat": 11.7167, "lon": 79.7667},
        "destination": {"code": "USLAX", "name": "Port of Los Angeles", "country": "United States", "lat": 33.7405, "lon": -118.2719},
        "distance_nm": 10240,
        "typical_days": 22.8,
    },
}


def _bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_lon = math.radians(lon2 - lon1)
    x = math.sin(d_lon) * math.cos(phi2)
    y = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(d_lon)
    bearing = math.degrees(math.atan2(x, y))
    return (bearing + 360.0) % 360.0


def interpolate_route(route_code: str, progress_pct: float) -> tuple[float, float, float]:
    points = ROUTE_WAYPOINTS.get(route_code, ROUTE_WAYPOINTS["ROUTE_A"])
    if len(points) < 2:
        return points[0][0], points[0][1], 90.0

    clamped = max(0.0, min(100.0, progress_pct)) / 100.0
    segments = len(points) - 1
    scaled = clamped * segments
    idx = min(int(scaled), segments - 1)
    local_t = scaled - idx

    lat1, lon1 = points[idx]
    lat2, lon2 = points[idx + 1]
    lat = lat1 + (lat2 - lat1) * local_t
    lon = lon1 + (lon2 - lon1) * local_t
    heading = _bearing_deg(lat1, lon1, lat2, lon2)
    return round(lat, 4), round(lon, 4), round(heading, 1)


def haversine_nm(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r_nm = 3440.065
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r_nm * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def build_pair_route(origin_code: str, dest_code: str) -> dict:
    if origin_code == "INMAA" and dest_code == "SGSIN":
        pts = ROUTE_WAYPOINTS["ROUTE_A"]
        return {"code": "INMAA-SGSIN", "distance_nm": 1590, "waypoints": [{"lat": a, "lon": b} for a, b in pts]}
    if origin_code == "SGSIN" and dest_code == "INMAA":
        pts = list(reversed(ROUTE_WAYPOINTS["ROUTE_A"]))
        return {"code": "SGSIN-INMAA", "distance_nm": 1590, "waypoints": [{"lat": a, "lon": b} for a, b in pts]}
    if origin_code == "INCUD" and dest_code == "USLAX":
        pts = ROUTE_WAYPOINTS["ROUTE_B"]
        return {"code": "INCUD-USLAX", "distance_nm": 10240, "waypoints": [{"lat": a, "lon": b} for a, b in pts]}
    if origin_code == "USLAX" and dest_code == "INCUD":
        pts = list(reversed(ROUTE_WAYPOINTS["ROUTE_B"]))
        return {"code": "USLAX-INCUD", "distance_nm": 10240, "waypoints": [{"lat": a, "lon": b} for a, b in pts]}

    # Dynamic waypoint corridor between any other pair
    anchors = {
        "INMAA": (13.0844, 80.2899),
        "INCUD": (11.7167, 79.7667),
        "SGSIN": (1.2644, 103.8220),
        "USLAX": (33.7405, -118.2719),
    }
    p1 = anchors.get(origin_code, (13.0844, 80.2899))
    p2 = anchors.get(dest_code, (1.2644, 103.8220))
    mid = (round((p1[0] + p2[0]) / 2 + 2.5, 4), round((p1[1] + p2[1]) / 2, 4))
    pts = [p1, mid, p2]
    dist = round(haversine_nm(p1[0], p1[1], mid[0], mid[1]) + haversine_nm(mid[0], mid[1], p2[0], p2[1]), 0)
    return {
        "code": f"{origin_code}-{dest_code}",
        "distance_nm": max(85, int(dist)),
        "waypoints": [{"lat": a, "lon": b} for a, b in pts],
    }
