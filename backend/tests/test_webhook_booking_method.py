import asyncio
import json
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from app.routers import payments


@pytest.fixture
def capture(monkeypatch):
    client = MagicMock()
    client.rpc.return_value.execute.return_value.data = None
    payment_query, booking_query = MagicMock(), MagicMock()
    client.table.side_effect = {"payments": payment_query, "bookings": booking_query}.__getitem__
    payment = {"id": "payment", "booking_id": "booking", "method": "upi", "status": "created"}
    booking = {"id": "booking", "payment_method": "cash", "payment_status": "pending", "total_amount": 500}
    for query, row in ((payment_query, payment), (booking_query, booking)):
        query.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value = SimpleNamespace(data=row)
        query.update.return_value.eq.return_value.eq.return_value.execute.return_value = SimpleNamespace(data=[row])

    booking_write = booking_query.update.return_value.eq.return_value.neq.return_value
    booking_write.eq.return_value.execute.return_value = SimpleNamespace(data=[booking])

    monkeypatch.setattr(payments, "db", lambda: client)
    monkeypatch.setattr(payments.gateway, "payments_enabled", lambda: True)
    monkeypatch.setattr(payments.gateway, "verify_webhook_signature", lambda *_: True)
    entity = {"id": "payment", "order_id": "order", "status": "captured", "method": "card"}
    request = SimpleNamespace(body=AsyncMock(return_value=json.dumps({"payload": {"payment": {"entity": entity}}}).encode()))

    def deliver():
        return asyncio.run(payments.razorpay_webhook(request, "test-signature"))

    return SimpleNamespace(deliver=deliver, payment=payment, booking=booking,
                           payment_query=payment_query, booking_query=booking_query)


def test_webhook_first_sets_booking_method_from_the_settled_order(capture):
    assert capture.deliver() == {"status": "ok"}
    capture.booking_query.update.assert_called_once_with(
        {"payment_method": "card", "payment_status": "paid", "settled_amount": 500}
    )


def test_webhook_retry_repairs_booking_after_payment_write(capture):
    payment_write = capture.payment_query.update.return_value.eq.return_value.eq.return_value
    booking_write = capture.booking_query.update.return_value.eq.return_value.neq.return_value.eq.return_value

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
    ("paid", "refund_pending"),
    ("created", "cancelled"),
])
def test_webhook_leaves_terminal_bookings_unchanged(capture, payment_status, booking_status):
    capture.payment["status"] = payment_status
    capture.booking["payment_status"] = booking_status

    assert capture.deliver() == {"status": "ok", "duplicate": True}
    capture.payment_query.update.assert_not_called()
    capture.booking_query.update.assert_not_called()


@pytest.fixture
def checkout(capture, monkeypatch):
    monkeypatch.setattr(payments.gateway, "verify_payment_signature", lambda *_: True)
    monkeypatch.setattr(payments.gateway, "to_paise", lambda value: round(value * 100))
    monkeypatch.setattr(payments, "_owned_booking", lambda *_: capture.booking.copy())
    monkeypatch.setattr(payments.gateway, "fetch_payment", lambda _: {
        "id": "payment", "order_id": "order", "status": "captured",
        "currency": "INR", "amount": 50000, "method": "card",
    })
    capture.payment["amount"] = 500
    capture.payment_query.select.return_value.eq.return_value.eq.return_value.maybe_single.return_value.execute.side_effect = (
        lambda: SimpleNamespace(data=capture.payment.copy())
    )

    def confirm():
        return payments.verify(
            "booking",
            {"razorpay_order_id": "order", "razorpay_payment_id": "payment", "razorpay_signature": "signature"},
            {"phone": "customer"},
        )

    capture.confirm = confirm
    return capture


def test_checkout_succeeds_when_webhook_wins_payment_and_booking_writes(checkout):
    payment_write = checkout.payment_query.update.return_value.eq.return_value.eq.return_value
    booking_write = checkout.booking_query.update.return_value.eq.return_value.neq.return_value.eq.return_value

    def webhook_won():
        checkout.payment.update(status="paid", gateway_payment_id="payment")
        checkout.booking.update(payment_status="paid", payment_method="upi")
        return SimpleNamespace(data=[])

    payment_write.execute.side_effect = webhook_won
    booking_write.execute.return_value = SimpleNamespace(data=[])

    result = checkout.confirm()
    assert result["ok"] and result["already_paid"]
    assert result["booking"]["payment_status"] == "paid"


@pytest.mark.parametrize("booking_status", ["paid", "refunded", "partially_refunded"])
def test_checkout_reports_refund_instead_of_success(checkout, booking_status):
    checkout.payment.update(status="refunded", gateway_payment_id="payment")
    checkout.booking["payment_status"] = booking_status

    with pytest.raises(payments.ApiError) as error:
        checkout.confirm()

    assert error.value.code == "payment_refunded"
    checkout.payment_query.update.assert_not_called()
    checkout.booking_query.update.assert_not_called()


def test_checkout_does_not_confirm_a_different_payment_reference(checkout):
    checkout.payment.update(status="paid", gateway_payment_id="another-payment")
    checkout.booking["payment_status"] = "paid"

    with pytest.raises(payments.ApiError) as error:
        checkout.confirm()

    assert error.value.code == "payment_state_changed"
    checkout.booking_query.update.assert_not_called()

def test_checkout_preserves_pending_refund(checkout):
    checkout.payment.update(status="paid", gateway_payment_id="payment")
    checkout.booking.update(status="cancelled", payment_status="refund_pending")

    with pytest.raises(payments.ApiError) as error:
        checkout.confirm()

    assert error.value.code == "payment_refunded"
    checkout.payment_query.update.assert_not_called()
    checkout.booking_query.update.assert_not_called()


def test_checkout_authorized_only_does_not_settle(checkout, monkeypatch):
    monkeypatch.setattr(payments.gateway, "fetch_payment", lambda _: {
        "id": "payment", "order_id": "order", "currency": "INR", "amount": 50000, "status": "authorized",
    })
    with pytest.raises(payments.ApiError) as error:
        checkout.confirm()
    assert error.value.code == "capture_pending"
    checkout.payment_query.update.assert_not_called()
    checkout.booking_query.update.assert_not_called()


def test_late_capture_submits_the_durable_refund(capture, monkeypatch):
    client = payments.db()
    capture.booking.update(status="cancelled", payment_status="cancelled")
    refund = {"id": "refund", "status": "pending"}
    client.rpc.return_value.execute.return_value.data = refund
    approve = MagicMock()
    monkeypatch.setattr(payments.ledger, "approve_refund", approve)
    capture.deliver()
    client.rpc.assert_called_once_with("record_cancelled_capture", {
        "p_booking": "booking", "p_payment": "payment", "p_reference": "payment",
    })
    approve.assert_called_once_with(refund, note="Payment captured after cancellation")
