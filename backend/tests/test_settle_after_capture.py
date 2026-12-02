import asyncio
import json
from unittest.mock import AsyncMock, MagicMock

from app.routers import payments


def test_authorization_waits_for_capture(monkeypatch):
    request = MagicMock()
    request.body = AsyncMock(return_value=json.dumps({"payload": {"payment": {"entity": {
        "order_id": "order", "id": "pay", "status": "authorized"
    }}}}).encode())
    monkeypatch.setattr(payments.gateway, "payments_enabled", lambda: True)
    monkeypatch.setattr(payments.gateway, "verify_webhook_signature", lambda *_: True)
    database = MagicMock()
    monkeypatch.setattr(payments, "db", database)
    assert asyncio.run(payments.razorpay_webhook(request, "signature"))["status"] == "ignored"
    database.assert_not_called()
