from unittest.mock import MagicMock

import pytest
from postgrest.exceptions import APIError

from app.db import execute_booking_update
from app.exceptions import ApiError
from app.routers import customer


@pytest.fixture
def address(monkeypatch):
    query = MagicMock()
    query.eq.return_value = query.select.return_value = query.update.return_value = query
    query.maybe_single.return_value.execute.return_value.data = {"full_address": "Old"}
    query.execute.return_value.data = [{}]
    monkeypatch.setattr(customer, "db", lambda: MagicMock(table=lambda _: query))

    def edit(**body):
        customer.update_address("a", body, {"phone": "9000000000"})
        return query.update.call_args.args[0]

    return edit


def test_address_edit_resets_or_replaces_pin(address):
    assert address(full_address="New") == {"full_address": "New", "latitude": None, "longitude": None}
    assert address(full_address="Old") == {"full_address": "Old"}
    assert address(label="Home") == {"label": "Home"}
    assert address(latitude=0, longitude=72) == {"latitude": 0, "longitude": 72}
    with pytest.raises(ApiError):
        address(latitude=23)
    with pytest.raises(ApiError):
        address(latitude=95, longitude=72)


def test_slot_conflict_mapping():
    query = MagicMock()
    query.execute.side_effect = APIError({"code": "23505", "message": "duplicate key bookings_active_provider_slot"})
    with pytest.raises(ApiError) as error:
        execute_booking_update(query)
    assert (error.value.status, error.value.code) == (409, "provider_slot_conflict")
    query.execute.side_effect = APIError({"code": "23505", "message": "other unique index"})
    with pytest.raises(APIError):
        execute_booking_update(query)
