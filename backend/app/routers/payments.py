"""Customer-facing payment endpoints.

The whole flow in three calls: open an order, hand it to Razorpay Checkout,
then prove the result.

The checkout callback and webhook verify Razorpay's signatures before
settling a booking.
"""

import json
from uuid import uuid4

from fastapi import APIRouter, Depends, Header, Request

from .. import ledger
from .. import payments as gateway
from ..db import db, one
from ..dependencies import require_customer
from ..events import insert_notification, notify_provider
from ..exceptions import ApiError
from ..pricing import round2

router = APIRouter(dependencies=[Depends(require_customer)])


def _customer_phone(claims: dict) -> str:
    return claims["phone"]


def _owned_booking(booking_id: str, phone: str) -> dict:
    row = one(
        db().table("bookings")
        .select("*")
        .eq("id", booking_id)
        .eq("customer_phone", phone)
        .maybe_single()
        .execute()
    )
    if not row:
        raise ApiError(404, "Booking not found")
    return row


@router.get("/config")
def config():
    """What the checkout screen needs before it can render."""
    return {
        "enabled": gateway.payments_enabled(),
        "gateway": gateway.RAZORPAY,
        "key_id": gateway.RAZORPAY_KEY_ID if gateway.payments_enabled() else None,
        "cash_supported": True,
        "methods": sorted(gateway.ONLINE_METHODS),
    }


@router.post("/order")
def create_order(booking_id: str, body: dict, claims: dict = Depends(require_customer)):
    """Open a Razorpay order for the amount the server already computed.

    The amount is never taken from the request: it comes from
    `bookings.total_amount`, which itself was priced server-side including any
    coupon and commission.
    """
    if not gateway.payments_enabled():
        raise ApiError(503, "Online payments are not available right now. Please pay by cash.", "payments_disabled")
    booking = _owned_booking(booking_id, _customer_phone(claims))
    if booking["status"] == "cancelled":
        raise ApiError(400, "This booking was cancelled")

    amount = round2(booking.get("total_amount") or 0)
    if amount <= 0:
        raise ApiError(400, "Nothing to pay for this booking")

    method = gateway.normalise_method(body.get("method"))
    if not gateway.is_online(method):
        raise ApiError(400, "Choose an online payment method")

    client = db()
    args = {
        "p_booking_id": booking_id,
        "p_customer_phone": _customer_phone(claims),
        "p_claim": str(uuid4()),
        "p_method": method,
        "p_amount": amount,
        "p_order_id": None,
    }
    checkout = client.rpc("ensure_razorpay_checkout_order", args).execute().data or {}
    if checkout.get("state") == "claimed":
        try:
            order = gateway.create_order(
                amount_paise=gateway.to_paise(amount),
                receipt=f"ls_{args['p_claim']}",
                notes={"booking_id": booking_id, "service": booking.get("service_name", "")},
            )
            if not order.get("order_id"):
                raise ApiError(502, "Could not start the payment", "payment_start_failed")
        except ApiError:
            # No order ID was returned to checkout. Only release our own claim.
            client.table("bookings").update(
                {"online_order_claim": None, "online_order_claimed_at": None}
            ).eq("id", booking_id).eq("online_order_claim", args["p_claim"]).execute()
            raise
        args["p_order_id"] = order["order_id"]
        checkout = client.rpc("ensure_razorpay_checkout_order", args).execute().data or {}

    state = checkout.get("state")
    if state == "in_progress":
        raise ApiError(409, "Checkout is opening. Try again in a moment.", "payment_order_in_progress")
    if state == "needs_reconciliation":
        raise ApiError(409, "Multiple earlier payment orders need review. Please contact support.",
                       "payment_order_reconciliation")
    if state != "ready":
        raise ApiError(409, "This booking is no longer available for online payment.", "payment_state_changed")

    return {
        "payment_id": checkout["payment_id"],
        "order_id": checkout["order_id"],
        "amount": amount,
        "currency": "INR",
        "key_id": gateway.checkout_key_id(),
    }


REFUND_STATUSES = {"refunded", "partially_refunded"}
SETTLEABLE_BOOKING_PAYMENT_STATUSES = {None, "cash", "pending", "paid"}


def _payment_by_id(client, payment_id: str) -> dict | None:
    return one(client.table("payments").select("*").eq("id", payment_id).maybe_single().execute())


def _payment_matches(payment: dict, payment_ref: str) -> bool:
    return payment["status"] == "paid" and payment.get("gateway_payment_id") == payment_ref


def _settle_online_payment(client, payment: dict, booking: dict, payment_ref: str, signature: str | None = None,
                           method: str | None = None) -> bool:
    def record_late_capture():
        refund = client.rpc("record_cancelled_capture", {
            "p_booking": booking["id"], "p_payment": payment["id"], "p_reference": payment_ref,
        }).execute().data
        if refund:
            ledger.approve_refund(refund, note="Payment captured after cancellation")

    if booking.get("status") == "cancelled":
        if payment.get("status") in REFUND_STATUSES or booking.get("payment_status") in REFUND_STATUSES:
            return False
        record_late_capture()
        return False
    payment_status = payment["status"]
    booking_status = booking.get("payment_status")
    if (
        payment_status in REFUND_STATUSES
        or booking_status not in SETTLEABLE_BOOKING_PAYMENT_STATUSES
    ):
        return False

    if payment_status == "paid":
        if payment.get("gateway_payment_id") and not _payment_matches(payment, payment_ref):
            raise ApiError(409, "The payment reference changed. Check your booking.", "payment_state_changed")
        if booking_status == "paid":
            return False
    else:
        changes = {
            "status": "paid",
            "gateway_payment_id": payment_ref,
            "captured_at": _now(),
            "failure_reason": None,
        }
        if method in gateway.ONLINE_METHODS:
            changes["method"] = method
        if signature is not None:
            changes["gateway_signature"] = signature
        updated = client.table("payments").update(changes).eq("id", payment["id"]).eq("status", payment_status).execute()
        if not updated.data:
            current = _payment_by_id(client, payment["id"])
            if current and current["status"] in REFUND_STATUSES:
                return False
            if not current or not _payment_matches(current, payment_ref):
                raise ApiError(409, "Payment changed while settling. Please retry.", "payment_state_changed")
            # The other handler recorded this capture. Either handler can finish the booking.

    settled_method = method if method in gateway.ONLINE_METHODS else payment.get("method")
    update = client.table("bookings").update(
        {
            "payment_status": "paid",
            "payment_method": settled_method or booking.get("payment_method"),
            "settled_amount": round2(booking.get("total_amount") or 0),
        }
    ).eq("id", booking["id"]).neq("status", "cancelled")
    if booking_status is None:
        update = update.is_("payment_status", "null")
    else:
        update = update.eq("payment_status", booking_status)
    if update.execute().data:
        return True
    # Cancellation can commit between the initial read and this conditional write.
    record_late_capture()
    return False


@router.post("/verify")
def verify(booking_id: str, body: dict, claims: dict = Depends(require_customer)):
    """Confirm a payment and settle the booking.

    Rejects unless Razorpay's signature matches what the server computes from
    `order_id` and `payment_id`, so a forged success callback is inert.
    """
    if not gateway.payments_enabled():
        raise ApiError(503, "Online payments are not available right now", "payments_disabled")
    booking = _owned_booking(booking_id, _customer_phone(claims))

    order_id = body.get("razorpay_order_id") if isinstance(body.get("razorpay_order_id"), str) else ""
    payment_ref = body.get("razorpay_payment_id") if isinstance(body.get("razorpay_payment_id"), str) else ""
    signature = body.get("razorpay_signature") if isinstance(body.get("razorpay_signature"), str) else ""
    if not (order_id and payment_ref and signature):
        raise ApiError(400, "Incomplete payment response", "bad_payment_response")

    if not gateway.verify_payment_signature(order_id, payment_ref, signature):
        raise ApiError(400, "Payment could not be verified. If money left your account, contact support.",
                       "signature_mismatch")

    client = db()
    payment = one(
        client.table("payments")
        .select("*")
        .eq("gateway_order_id", order_id)
        .eq("booking_id", booking_id)
        .maybe_single()
        .execute()
    )
    if not payment:
        raise ApiError(404, "No payment was started for this booking")
    # The order was opened for a specific amount; a tampered client cannot pay
    # less and have it accepted.
    if gateway.to_paise(payment.get("amount") or 0) != gateway.to_paise(booking.get("total_amount") or 0):
        raise ApiError(400, "Payment amount does not match this booking", "amount_mismatch")

    method = payment.get("method")
    if payment.get("status") not in REFUND_STATUSES and payment.get("status") != "paid":
        entity = gateway.fetch_payment(payment_ref)
        if (entity.get("id") != payment_ref or entity.get("order_id") != order_id
                or entity.get("status") != "captured" or entity.get("currency") != "INR"
                or entity.get("amount") != gateway.to_paise(payment["amount"])
                or entity.get("method") not in gateway.ONLINE_METHODS):
            raise ApiError(409, "Payment confirmation is pending. Check your bookings before paying again.",
                           "capture_pending")
        method = entity["method"]
    settled = _settle_online_payment(client, payment, booking, payment_ref, signature, method)
    current_booking = _owned_booking(booking_id, _customer_phone(claims))
    current_payment = _payment_by_id(client, payment["id"])
    refund_status = current_booking.get("payment_status")
    if refund_status == "refund_pending":
        raise ApiError(409, "A refund is pending. Check your booking for details.", "payment_refunded")
    if refund_status == "partially_refunded":
        raise ApiError(409, "This payment was partially refunded. Check your booking for details.", "payment_refunded")
    if refund_status == "refunded" or (current_payment and current_payment["status"] in REFUND_STATUSES):
        raise ApiError(409, "A refund was recorded for this payment. Check your booking for details.", "payment_refunded")
    if (
        current_booking.get("status") == "cancelled"
        or current_booking.get("payment_status") != "paid"
        or not current_payment
        or not _payment_matches(current_payment, payment_ref)
    ):
        raise ApiError(409, "Payment confirmation is pending. Check your booking before paying again.", "payment_state_changed")
    if not settled:
        return {"ok": True, "already_paid": True, "booking": current_booking}

    if booking.get("professional_id"):
        notify_provider(
            booking["professional_id"],
            "payment",
            "Payment received",
            f"Rs {round2(booking.get('total_amount') or 0):g} received for the "
            f"{booking.get('service_name')} booking.",
            booking_id,
        )
    insert_notification(
        booking.get("customer_phone"),
        "payment",
        "Payment Confirmed",
        f"Rs {round2(booking.get('total_amount') or 0):g} received for your "
        f"{booking.get('service_name')} booking.",
        booking_id,
    )
    return {"ok": True, "booking": current_booking}


@router.get("/bookings/{booking_id}")
def booking_payments(booking_id: str, claims: dict = Depends(require_customer)):
    """Every attempt on this booking, so a customer can see a failed one."""
    _owned_booking(booking_id, _customer_phone(claims))
    rows = (
        db().table("payments")
        .select("*")
        .eq("booking_id", booking_id)
        .order("created_at", desc=True)
        .execute()
    ).data or []
    return rows


def _now() -> str:
    from datetime import datetime, timezone

    return datetime.now(timezone.utc).isoformat()


# ---------------------------------------------------------------------------
# Webhook
# ---------------------------------------------------------------------------
# Mounted outside the customer guard: Razorpay cannot present a customer JWT, it
# presents an HMAC of the raw body. Kept in this module so all gateway knowledge
# stays in one file, but it carries its own authentication.
webhook = APIRouter()


@webhook.post("/webhook")
async def razorpay_webhook(request: Request, x_razorpay_signature: str = Header(default="")):
    """Server-to-server settlement.

    The signature is checked against the raw bytes: re-serialising the parsed JSON
    would change the payload and the HMAC would never match.
    """
    raw = await request.body()
    if not gateway.payments_enabled():
        return {"status": "ignored", "reason": "payments disabled"}
    if not gateway.verify_webhook_signature(raw, x_razorpay_signature):
        raise ApiError(401, "Invalid webhook signature", "bad_webhook_signature")

    try:
        event = json.loads(raw.decode("utf-8"))
    except (ValueError, UnicodeDecodeError):
        raise ApiError(400, "Malformed webhook payload")

    entity = event.get("payload", {}).get("payment", {}).get("entity", {})
    order_id = entity.get("order_id")
    payment_ref = entity.get("id")
    status = entity.get("status")
    if not (order_id and payment_ref):
        return {"status": "ignored", "reason": "no order in payload"}

    if status not in {"captured", "failed"}:
        return {"status": "ignored", "reason": f"unhandled status {status}"}

    client = db()
    payment = one(
        client.table("payments").select("*").eq("gateway_order_id", order_id).maybe_single().execute()
    )
    if not payment:
        return {"status": "ignored", "reason": "unknown order"}
    if payment.get("status") in REFUND_STATUSES:
        return {"status": "ok", "duplicate": True}

    if status == "failed":
        if payment["status"] == "paid":
            return {"status": "ok", "duplicate": True}
        client.table("payments").update(
            {"status": "failed", "failure_reason": entity.get("error_description") or "Payment failed"}
        ).eq("id", payment["id"]).eq("status", payment["status"]).execute()
        return {"status": "ok", "recorded": "failed"}

    booking = one(
        client.table("bookings").select("*").eq("id", payment["booking_id"]).maybe_single().execute()
    )
    if not booking:
        return {"status": "ignored", "reason": "booking missing"}

    if not _settle_online_payment(client, payment, booking, payment_ref, method=entity.get("method")):
        return {"status": "ok", "duplicate": True}
    if booking.get("professional_id"):
        notify_provider(
            booking["professional_id"],
            "payment",
            "Payment received",
            f"Rs {round2(booking.get('total_amount') or 0):g} received for the {booking.get('service_name')} booking.",
            booking["id"],
        )
    return {"status": "ok"}
