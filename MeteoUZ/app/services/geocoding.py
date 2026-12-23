import math
from app.database.models import District


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def find_nearest_district(lat: float, lon: float, districts: list[District]) -> tuple[District, float]:
    best = districts[0]
    best_dist = float("inf")
    for d in districts:
        km = haversine_km(lat, lon, d.latitude, d.longitude)
        if km < best_dist:
            best_dist = km
            best = d
    return best, round(best_dist, 1)
