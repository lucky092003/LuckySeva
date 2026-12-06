import math
import time

from fastapi import APIRouter, Query

from ..db import db, one
from ..exceptions import ApiError
from ..service_area import covers_location, haversine_km as _haversine_km

router = APIRouter()

DEFAULT_NEARBY_RADIUS_KM = 30.0
DEFAULT_NEARBY_LIMIT = 5
NEARBY_SCAN_LIMIT = 200
PUBLIC_PROFESSIONAL_FIELDS = (
    "id,name,category_slug,skills,experience_years,rating,reviews_count,completed_jobs,"
    "starting_price,avatar_url,distance_km,status,bio,service_area,"
    "kyc_status,accepting_jobs"
)

LOCATION_FIELDS = f"{PUBLIC_PROFESSIONAL_FIELDS},latitude,longitude,service_radius_km"


def _public_professional(row: dict) -> dict:
    return {field: row[field] for field in PUBLIC_PROFESSIONAL_FIELDS.split(",") if field in row}


def _as_float(value) -> float | None:
    try:
        if value is None:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _rating_of(pro: dict) -> float:
    return _as_float(pro.get("rating")) or 0.0


def _with_distance(pros: list[dict], latitude: float, longitude: float) -> list[dict]:
    """Override the stored `distance_km` with the real great-circle distance."""
    out: list[dict] = []
    for pro in pros:
        pro_lat = _as_float(pro.get("latitude"))
        pro_lng = _as_float(pro.get("longitude"))
        if pro_lat is None or pro_lng is None:
            out.append({**pro, "distance_km": _as_float(pro.get("distance_km")) or 0.0})
        else:
            out.append({**pro, "distance_km": round(_haversine_km(latitude, longitude, pro_lat, pro_lng), 1)})
    return out


def _professional_pages(make_query, latitude, longitude, radius_km):
    angle = radius_km / 6371.0
    lat_span = math.degrees(angle) + 1e-8
    south, north = max(-90, latitude - lat_span), min(90, latitude + lat_span)
    lon_span = 180.0
    if south > -90 and north < 90:
        lon_span = math.degrees(math.asin(min(1.0, math.sin(angle) / math.cos(math.radians(latitude))))) + 1e-8
    offset = 0
    while True:
        query = make_query().gte("latitude", south).lte("latitude", north)
        # Crossing the date line needs both longitude ranges. Latitude alone is a safe prefilter there.
        if longitude - lon_span >= -180 and longitude + lon_span <= 180:
            query = query.gte("longitude", longitude - lon_span).lte("longitude", longitude + lon_span)
        page = query.order("id").range(offset, offset + NEARBY_SCAN_LIMIT - 1).execute().data or []
        yield from page
        if len(page) < NEARBY_SCAN_LIMIT:
            return
        offset += len(page)


def _nearby_professionals(
    category_slug: str | None,
    latitude: float | None,
    longitude: float | None,
    radius_km: float,
    limit: int,
) -> list[dict]:
    """Best `limit` professionals of a category, closest first when coords are known."""
    if not category_slug:
        return []
    client = db()

    def make_query():
        return (
            client.table("professionals")
            .select(LOCATION_FIELDS)
            .eq("category_slug", category_slug)
            .eq("kyc_status", "approved")
            .eq("accepting_jobs", True)
        )

    if latitude is None or longitude is None:
        rows = make_query().order("rating", desc=True).limit(limit).execute().data or []
        return [{**r, "distance_km": _as_float(r.get("distance_km")) or 0.0} for r in rows[:limit]]
    rows = _professional_pages(make_query, latitude, longitude, radius_km)

    nearby: list[dict] = []
    for row in rows:
        pro_lat = _as_float(row.get("latitude"))
        pro_lng = _as_float(row.get("longitude"))
        if pro_lat is None or pro_lng is None:
            continue
        km = _haversine_km(latitude, longitude, pro_lat, pro_lng)
        if km > radius_km or not covers_location(row, (latitude, longitude)):
            continue
        nearby.append({**row, "distance_km": round(km, 1)})

    nearby.sort(key=lambda r: (r["distance_km"], -_rating_of(r)))
    return nearby[:limit]


@router.get("")
def home():
    client = db()
    categories = client.table("categories").select("*").order("sort_order").execute()
    professionals = (
        client.table("professionals").select(PUBLIC_PROFESSIONAL_FIELDS).eq("kyc_status", "approved").order("rating", desc=True).limit(6).execute()
    )
    popular = client.table("services").select("*").eq("popular", True).limit(8).execute()
    return {
        "categories": categories.data or [],
        "professionals": professionals.data or [],
        "popular": popular.data or [],
    }


LANDING_TTL_SECONDS = 300
_landing_cache: dict = {"at": 0.0, "data": None}


def _count(client, table: str, **eq) -> int:
    q = client.table(table).select("id", count="exact", head=True)
    for column, value in eq.items():
        q = q.eq(column, value)
    return q.execute().count or 0


def _public_name(full_name: str) -> str:
    """'Priya Sharma' -> 'Priya S.' - a review is public, the surname is not."""
    parts = (full_name or "").split()
    if not parts:
        return "Verified customer"
    first = parts[0].capitalize()
    return f"{first} {parts[1][0].upper()}." if len(parts) > 1 else first


def _city_of(service_area: str) -> str | None:
    """Best-effort city: the last comma-separated part of 'Koramangala, Bengaluru'."""
    city = (service_area or "").split(",")[-1].strip()
    return city.title() if len(city) > 2 else None


def _build_landing() -> dict:
    client = db()

    categories = client.table("categories").select("*").order("sort_order").execute().data or []
    services = (
        client.table("services").select("category_id,starting_price,popular").limit(2000).execute().data or []
    )
    by_category: dict[str, dict] = {}
    for svc in services:
        entry = by_category.setdefault(svc["category_id"], {"min": None, "popular": False, "count": 0})
        price = _as_float(svc.get("starting_price"))
        if price and price > 0 and (entry["min"] is None or price < entry["min"]):
            entry["min"] = price
        entry["popular"] = entry["popular"] or bool(svc.get("popular"))
        entry["count"] += 1

    category_rows = [
        {
            "slug": c["slug"],
            "name": c["name"],
            "description": c.get("description") or "",
            "starting_price": by_category.get(c["id"], {}).get("min"),
            "popular": by_category.get(c["id"], {}).get("popular", False),
            "services_count": by_category.get(c["id"], {}).get("count", 0),
        }
        for c in categories
    ]

    rating_rows = client.table("reviews").select("rating").limit(10000).execute().data or []
    ratings = [r["rating"] for r in rating_rows if r.get("rating")]
    rating_avg = round(sum(ratings) / len(ratings), 1) if ratings else None

    review_rows = (
        client.table("reviews")
        .select("customer_name,rating,comment,created_at,professional_id")
        .gte("rating", 4)
        .order("created_at", desc=True)
        .limit(60)
        .execute()
        .data
        or []
    )
    category_by_pro: dict[str, str] = {}
    pro_ids = list({r["professional_id"] for r in review_rows if r.get("professional_id")})
    if pro_ids:
        pros = client.table("professionals").select("id,category_slug").in_("id", pro_ids).execute().data or []
        category_by_pro = {p["id"]: p["category_slug"] for p in pros}
    category_name = {c["slug"]: c["name"] for c in categories}
    testimonials = [
        {
            "name": _public_name(r.get("customer_name", "")),
            "rating": r["rating"],
            "comment": r["comment"].strip(),
            "service": category_name.get(category_by_pro.get(r.get("professional_id", ""), "")),
        }
        for r in review_rows
        if len((r.get("comment") or "").strip()) >= 40
    ][:3]

    areas = client.table("professionals").select("service_area").limit(1000).execute().data or []
    cities: list[str] = []
    for row in areas:
        city = _city_of(row.get("service_area", ""))
        if city and city not in cities:
            cities.append(city)

    return {
        "stats": {
            "categories": len([c for c in category_rows if c["services_count"] > 0]),
            "services": len(services),
            "professionals": _count(client, "professionals"),
            "completed_bookings": _count(client, "bookings", status="completed"),
            "reviews": len(ratings),
            "rating_avg": rating_avg,
            "cities": len(cities),
        },
        "categories": category_rows,
        "testimonials": testimonials,
        "cities": cities[:12],
    }


@router.get("/landing")
def landing():
    """Public, aggregate-only numbers for the marketing page. Cached for a few minutes."""
    now = time.monotonic()
    if _landing_cache["data"] is not None and now - _landing_cache["at"] < LANDING_TTL_SECONDS:
        return _landing_cache["data"]
    data = _build_landing()
    _landing_cache.update(at=now, data=data)
    return data


@router.get("/categories")
def categories():
    client = db()
    res = client.table("categories").select("*").order("sort_order").execute()
    return res.data or []


@router.get("/categories/{slug}")
def category(slug: str):
    client = db()
    cat = one(client.table("categories").select("*").eq("slug", slug).maybe_single().execute())
    if not cat:
        raise ApiError(404, "Category not found")
    services = client.table("services").select("*").eq("category_id", cat["id"]).execute()
    return {"category": cat, "services": services.data or []}


@router.get("/categories/{slug}/services")
def category_services(slug: str):
    client = db()
    cat = one(client.table("categories").select("id").eq("slug", slug).maybe_single().execute())
    if not cat:
        raise ApiError(404, "Category not found")
    services = (
        client.table("services").select("*").eq("category_id", cat["id"]).order("name").execute()
    )
    return services.data or []


@router.get("/services")
def services(category_slug: str | None = None):
    client = db()
    if category_slug:
        cat = one(client.table("categories").select("id").eq("slug", category_slug).maybe_single().execute())
        if not cat:
            raise ApiError(404, "Category not found")
        res = (
            client.table("services")
            .select("*")
            .eq("category_id", cat["id"])
            .order("name")
            .execute()
        )
        return res.data or []
    res = client.table("services").select("*").order("name").execute()
    return res.data or []


@router.get("/services/{service_id}")
def service(
    service_id: str,
    latitude: float | None = None,
    longitude: float | None = None,
    radius_km: float = Query(default=DEFAULT_NEARBY_RADIUS_KM, gt=0, le=500),
    limit: int = Query(default=DEFAULT_NEARBY_LIMIT, ge=1, le=20),
):
    client = db()
    svc = one(
        client.table("services")
        .select("*, category:categories(*)")
        .eq("id", service_id)
        .maybe_single()
        .execute()
    )
    if not svc:
        raise ApiError(404, "Service not found")
    providers = (
        client.table("professional_services")
        .select(f"professional:professionals({LOCATION_FIELDS})")
        .eq("service_id", service_id)
        .execute()
    )
    category = svc.get("category") or {}
    category_slug = category.get("slug")
    if not category_slug:
        cat_row = one(
            client.table("categories").select("slug").eq("id", svc["category_id"]).maybe_single().execute()
        )
        category_slug = (cat_row or {}).get("slug")
    has_coords = latitude is not None and longitude is not None
    nearby = _nearby_professionals(
        category_slug,
        latitude if has_coords else None,
        longitude if has_coords else None,
        radius_km,
        limit,
    )
    linked = [
        row["professional"] for row in (providers.data or [])
        if row.get("professional") and row["professional"].get("kyc_status") == "approved"
        and row["professional"].get("accepting_jobs") is True
    ]
    if has_coords:
        linked = _with_distance(linked, latitude, longitude)
    return {
        "service": svc,
        "covers_location": any(covers_location(row, (latitude, longitude)) for row in linked) if has_coords else None,
        "providers": [_public_professional(row) for row in linked],
        "nearby": [_public_professional(row) for row in nearby],
        "nearby_radius_km": radius_km,
        "nearby_category_slug": category_slug,
    }


@router.get("/professionals")
def professionals(
    category_slug: str | None = None,
    query: str | None = None,
    latitude: float | None = None,
    longitude: float | None = None,
    radius_km: float = Query(default=DEFAULT_NEARBY_RADIUS_KM, gt=0, le=500),
    limit: int = Query(default=50, le=100),
):
    """Professionals of a category, filtered by distance when customer coords are known.

    A professional shows only when the great-circle distance from the customer is
    within `radius_km` AND within the professional's own `service_radius_km`
    (default 60 km). Without customer coordinates nothing is returned so a
    customer never sees professionals hundreds of kilometres away.
    """
    client = db()

    def make_query():
        q = client.table("professionals").select(LOCATION_FIELDS).eq("kyc_status", "approved")
        if category_slug and category_slug != "all":
            q = q.eq("category_slug", category_slug)
        if query:
            q = q.or_(f"name.ilike.%{query}%,bio.ilike.%{query}%,service_area.ilike.%{query}%")
        return q

    if latitude is None or longitude is None:
        return []
    rows = _professional_pages(make_query, latitude, longitude, radius_km)

    nearby: list[dict] = []
    for row in rows:
        pro_lat = _as_float(row.get("latitude"))
        pro_lng = _as_float(row.get("longitude"))
        if pro_lat is None or pro_lng is None:
            continue
        km = _haversine_km(latitude, longitude, pro_lat, pro_lng)
        if km > radius_km or not covers_location(row, (latitude, longitude)):
            continue
        nearby.append({**row, "distance_km": round(km, 1)})

    nearby.sort(key=lambda r: (r["distance_km"], -_rating_of(r)))
    return [_public_professional(row) for row in nearby[:limit]]


@router.get("/professionals/{professional_id}")
def professional(professional_id: str):
    client = db()
    pro = one(
        client.table("professionals").select(PUBLIC_PROFESSIONAL_FIELDS).eq("kyc_status", "approved").eq("id", professional_id).maybe_single().execute()
    )
    if not pro:
        raise ApiError(404, "Professional not found")
    services = (
        client.table("professional_services")
        .select("*, service:services(*)")
        .eq("professional_id", professional_id)
        .execute()
    )
    reviews = (
        client.table("reviews")
        .select("*")
        .eq("professional_id", professional_id)
        .order("created_at", desc=True)
        .execute()
    )
    return {
        "professional": pro,
        "services": services.data or [],
        "reviews": reviews.data or [],
    }


@router.get("/reviews/{professional_id}")
def reviews(professional_id: str):
    client = db()
    res = (
        client.table("reviews")
        .select("*")
        .eq("professional_id", professional_id)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data or []


@router.get("/search")
def search(q: str = ""):
    q = q.strip()
    if not q:
        raise ApiError(400, "Query parameter q required")
    client = db()
    professionals = (
        client.table("professionals")
        .select(PUBLIC_PROFESSIONAL_FIELDS)
        .eq("kyc_status", "approved")
        .or_(f"skills.cs.{{{q}}},name.ilike.%{q}%,bio.ilike.%{q}%")
        .limit(10)
        .execute()
    )
    services = (
        client.table("services")
        .select("*")
        .or_(f"name.ilike.%{q}%,description.ilike.%{q}%")
        .limit(10)
        .execute()
    )
    return {
        "professionals": professionals.data or [],
        "services": services.data or [],
    }
