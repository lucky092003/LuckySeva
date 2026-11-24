import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.routers import payments


@pytest.fixture
def capture(monkeypatch):
    client = MagicMock()
    payment_query, booking_query = MagicMock(), MagicMock()
    client.table.side_effect = {"payments": payment_query, "bookings": booking_query}.__getitem__
    payment = {"id": "payment", "booking_id": "booking", "method": "upi", "status": "created"}
    booking = {"id": "booking", "payment_method": "cash", "payment_status": "pending", "total_amount": 500}
    for query, row in ((payment_query, payment), (booking_query, booking)):
        query.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value = SimpleNamespace(data=row)
        query.update.return_value.eq.return_value.eq.return_value.execute.return_value = SimpleNamespace(data=[row])

    monkeypatch.setattr(payments, "db", lambda: client)
    monkeypatch.setattr(payments.gateway, "payments_enabled", lambda: True)
    monkeypatch.setattr(payments.gateway, "verify_webhook_signature", lambda *_: True)
    entity = {"id": "payment", "order_id": "order", "status": "captured"}
    request = SimpleNamespace(body=AsyncMock(return_value=json.dumps({"payload": {"payment": {"entity": entity}}}).encode()))

    def deliver():
        return asyncio.run(payments.razorpay_webhook(request, "test-signature"))

    return SimpleNamespace(deliver=deliver, payment=payment, booking=booking,
                           payment_query=payment_query, booking_query=booking_query)


def test_webhook_first_sets_booking_method_from_the_settled_order(capture):
    assert capture.deliver() == {"status": "ok"}
    capture.booking_query.update.assert_called_once_with(
        {"payment_method": "upi", "payment_status": "paid", "settled_amount": 500}
    )


def test_webhook_retry_repairs_booking_after_payment_write(capture):
    payment_write = capture.payment_query.update.return_value.eq.return_value.eq.return_value
    booking_write = capture.booking_query.update.return_value.eq.return_value.eq.return_value

    def record_payment():
        capture.payment["status"] = "paid"
        return SimpleNamespace(data=[capture.payment])

    payment_write.execute.side_effect = record_payment
    booking_write.execute.side_effect = [RuntimeError("booking update failed"), SimpleNamespace(data=[capture.booking])]
    with pytest.raises(RuntimeError, match="booking update failed"):
        capture.deliver()

    assert capture.deliver() == {"status": "ok"}
    capture.payment_query.update.assert_called_once()
    assert booking_write.execute.call_count == 2


@pytest.mark.parametrize("payment_status,booking_status", [
    ("refunded", "paid"),
    ("created", "partially_refunded"),
    ("created", "refunded"),
    ("paid", "paid"),
])
def test_webhook_leaves_terminal_bookings_unchanged(capture, payment_status, booking_status):
    capture.payment["status"] = payment_status
    capture.booking["payment_status"] = booking_status

    assert capture.deliver() == {"status": "ok", "duplicate": True}
    capture.payment_query.update.assert_not_called()
    capture.booking_query.update.assert_not_called()
