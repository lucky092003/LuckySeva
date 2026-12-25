import sys
from datetime import date, timedelta
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.exceptions import ApiError
from app.routers import customer

SERVICE_ID = "svc-1"
FUTURE_DATE = (date.today() + timedelta(days=5)).isoformat()


class Query:
    def __init__(self, data):
        self._data = data

    def select(self, *_a, **_k):
        return self

    def eq(self, *_a, **_k):
        return self

    def order(self, *_a, **_k):
        return self

    def limit(self, *_a, **_k):
        return self

    def in_(self, *_a, **_k):
        return self

    def maybe_single(self):
        return self

    def insert(self, *_a, **_k):
        return self

    def execute(self):
        return type("Res", (), {"data": self._data})()


class TablesClient:
    def __init__(self, tables: dict):
        self._tables = tables
        self.inserted: list[dict] = []

    def table(self, name):
        if name == "bookings":
            client = self

            class Inserting(Query):
                def insert(self, row):
                    client.inserted.append(row)
                    return self

            return Inserting([{"id": "booking-1"}])
        return Query(self._tables.get(name))


@pytest.fixture()
def booking_client(monkeypatch: pytest.MonkeyPatch):
    """A client with an eligible auto-assignment provider."""

    def run(body: dict):
        client = TablesClient(
            {
                "profiles": {"name": "Asha", "phone": "9999999999"},
                "services": {"id": SERVICE_ID, "name": "Switch Repair", "starting_price": 149},
                "professionals": [{"id": "p-1", "latitude": 28.48, "longitude": 77.29}],
                "professional_services": [{"professional_id": "p-1"}],
                "admin_settings": None,
                "addresses": None,
                "notifications": None,
            }
        )
        monkeypatch.setattr(customer, "db", lambda: client)
        customer.create_booking(body, {"phone": "9999999999"})
        return client.inserted[0]

    return run


def base_body(**overrides) -> dict:
    body = {
        "customer_name": "Asha",
        "customer_address": "12 MG Road, Bengaluru",
        "latitude": 28.48,
        "longitude": 77.29,
        "service_id": SERVICE_ID,
        "scheduled_date": FUTURE_DATE,
        "scheduled_time": "10:00 AM",
    }
    body.update(overrides)
    return body


def test_valid_schedule_is_stored(booking_client) -> None:
    row = booking_client(base_body())
    assert row["scheduled_date"] == FUTURE_DATE
    assert row["scheduled_time"] == "10:00"


def test_missing_date_is_rejected(booking_client) -> None:
    """`scheduled_date` is NOT NULL, so an empty string used to reach Postgres.

    Regression: the driver raised 22P02, nothing catches it (only ApiError has a
    handler) and the customer got a bare 500 that the client swallowed.
    """
    body = base_body()
    body.pop("scheduled_date")
    with pytest.raises(ApiError) as err:
        booking_client(body)
    assert "scheduled_date" in str(err.value)


@pytest.mark.parametrize("bad", ["", "next friday", "05-10-2026", "2026-13-45", 20261005, None])
def test_malformed_date_is_rejected(booking_client, bad) -> None:
    with pytest.raises(ApiError) as err:
        booking_client(base_body(scheduled_date=bad))
    assert "scheduled_date" in str(err.value)


@pytest.mark.parametrize("bad", ["", "   ", None, 1000])
def test_missing_or_blank_time_is_rejected(booking_client, bad) -> None:
    with pytest.raises(ApiError) as err:
        booking_client(base_body(scheduled_time=bad))
    assert "scheduled_time" in str(err.value)


def test_time_is_trimmed_before_storage(booking_client) -> None:
    assert booking_client(base_body(scheduled_time="  10:00 AM "))["scheduled_time"] == "10:00"


def test_price_is_still_recomputed_not_taken_from_the_body(booking_client) -> None:
    """Guards the money path against a regression while touching this handler."""
    row = booking_client(base_body(base_price=1, total_amount=1, visit_fee=0))
    assert row["base_price"] == 149
    assert row["total_amount"] == 149

def test_past_date_does_not_create_booking(booking_client) -> None:
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    with pytest.raises(ApiError) as err:
        booking_client(base_body(scheduled_date=yesterday))
    assert err.value.code == "invalid_booking_slot"


def test_invalid_slot_does_not_create_booking(booking_client) -> None:
    with pytest.raises(ApiError) as err:
        booking_client(base_body(scheduled_time="anytime"))
    assert err.value.code == "invalid_booking_slot"


@pytest.mark.parametrize("label", ["10:00", "1\u0660:00"])
def test_create_normalizes_slot(booking_client, label):
    assert booking_client(base_body(scheduled_time=label))["scheduled_time"] == "10:00"
