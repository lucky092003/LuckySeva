import math

DEFAULT_SERVICE_RADIUS_KM = 60.0
COORDINATE_FIELDS = "latitude, longitude, service_radius_km"
EARTH_RADIUS_KM = 6371.0


def haversine_km(a_lat: float, a_lng: float, b_lat: float, b_lng: float) -> float:
    to_rad = math.radians
    d_lat = to_rad(b_lat - a_lat)
    d_lng = to_rad(b_lng - a_lng)
    a = math.sin(d_lat / 2) ** 2 + math.cos(to_rad(a_lat)) * math.cos(to_rad(b_lat)) * math.sin(d_lng / 2) ** 2
    return EARTH_RADIUS_KM * 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1 - a)))


def coordinates(row: dict) -> tuple[float, float] | None:
    lat, lng = row.get("latitude"), row.get("longitude")
    if type(lat) not in (int, float) or type(lng) not in (int, float):
        return None
    if -90 <= lat <= 90 and -180 <= lng <= 180:
        return lat, lng
    return None


def covers_location(professional: dict, location: tuple[float, float] | None) -> bool:
    origin = coordinates(professional)
    if origin is None or location is None:
        return False
    radius = professional.get("service_radius_km")
    if radius is None or radius == 0:
        radius = DEFAULT_SERVICE_RADIUS_KM
    return haversine_km(*origin, *location) <= radius
