from functools import lru_cache

from postgrest.exceptions import APIError

from supabase import create_client, Client

from . import config
from .exceptions import ApiError


@lru_cache(maxsize=1)
def db() -> Client:
    url = config.require_env("SUPABASE_URL")
    key = config.require_env("SUPABASE_SERVICE_ROLE_KEY")
    return create_client(url, key)


def one(res):
    """postgrest's maybe_single().execute() returns None on zero rows, not a response."""
    return None if res is None else res.data


def execute_booking_update(query):
    """Translate only the scheduling index violation, preserving unrelated DB errors."""
    try:
        return query.execute()
    except APIError as exc:
        if exc.code == "23505" and "bookings_active_provider_slot" in exc.message:
            raise ApiError(
                409, "This professional already has a job at that time. Choose another slot.",
                "provider_slot_conflict",
            ) from exc
        raise
