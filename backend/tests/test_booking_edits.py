from unittest.mock import MagicMock

import pytest
from postgrest.exceptions import APIError

from app.db import execute_booking_update
from app.exceptions import ApiError
from app.routers import customer, provider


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


@pytest.mark.parametrize("won", [False, True])
def test_accept_uses_locked_result_before_notifying(monkeypatch, won):
    client = MagicMock()
    job = {"id": "b", "professional_id": "p", "service_id": "s", "status": "confirmed"}
    partner = {"name": "Dev", "kyc_status": "approved", "accepting_jobs": True}
    client.table.return_value.select.return_value.eq.return_value.maybe_single.return_value.execute.side_effect = [
        MagicMock(data=partner), MagicMock(data=job),
    ]
    assigned = dict(job, status="assigned", customer_phone="9000000000", service_name="Repair")
    client.rpc.return_value.execute.return_value.data = assigned if won else None
    notify = MagicMock()
    monkeypatch.setattr(provider, "db", lambda: client)
    monkeypatch.setattr(provider, "insert_notification", notify)
    if won:
        assert provider.accept("b", {"professional_id": "p"}) == assigned
        notify.assert_called_once()
        assert notify.call_args.args[0] == assigned["customer_phone"]
    else:
        with pytest.raises(ApiError) as error:
            provider.accept("b", {"professional_id": "p"})
        assert error.value.status == 409
        notify.assert_not_called()
    client.rpc.assert_called_once_with("accept_provider_booking", {
        "p_booking_id": "b", "p_professional_id": "p", "p_expected_owner": "p", "p_service_id": "s",
    })
