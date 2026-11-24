import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

from app.routers import payments


def test_webhook_first_sets_booking_method_from_the_settled_order(monkeypatch):
    client = MagicMock()
    payment_query, booking_query = MagicMock(), MagicMock()
    client.table.side_effect = {"payments": payment_query, "bookings": booking_query}.__getitem__
    payment_query.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value = SimpleNamespace(
        data={"id": "payment", "booking_id": "booking", "method": "upi", "status": "created"}
    )
    booking_query.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value = SimpleNamespace(
        data={"id": "booking", "payment_method": "cash", "total_amount": 500}
    )
    monkeypatch.setattr(payments, "db", lambda: client)
    monkeypatch.setattr(payments.gateway, "payments_enabled", lambda: True)
    monkeypatch.setattr(payments.gateway, "verify_webhook_signature", lambda *_: True)
    entity = {"id": "payment", "order_id": "order", "status": "captured"}
    request = SimpleNamespace(body=AsyncMock(return_value=json.dumps({"payload": {"payment": {"entity": entity}}}).encode()))
    assert asyncio.run(payments.razorpay_webhook(request, "test-signature")) == {"status": "ok"}
    booking_query.update.assert_called_once_with({"payment_method": "upi", "payment_status": "paid", "settled_amount": 500})
