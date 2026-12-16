"""LuckySeva Assistant proxy and role-scoped administrative overview."""

import logging
import re
from typing import Literal
from uuid import UUID, uuid4
from urllib.parse import urlsplit

import httpx
from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from .. import config
from ..db import db
from ..dependencies import bearer, get_claims
from ..exceptions import ApiError
from . import admin

logger = logging.getLogger(__name__)
router = APIRouter()

MAX_MESSAGES = 16
SUPPORTED_ROLES = {'customer', 'provider', 'admin'}

ADMIN_OVERVIEW_REQUEST = re.compile(
    r"\b(summarize platform|platform (overview|activity|totals)|how many|"
    r"(show|what are|current|total) (our |the )?(platform fees|refunds|revenue|bookings|customers|providers))\b",
    re.IGNORECASE,
)


def _admin_overview() -> str:
    stats = admin.dashboard_totals()
    return (
        f"Platform overview\n"
        f"Bookings: {stats['bookings']:,}\n"
        f"Customers: {stats['customers']:,}\n"
        f"Providers: {stats['providers']:,}\n"
        f"Reviews: {stats['reviews']:,}\n"
        f"Booking value (GMV): ?{stats['gmv']:,.2f}\n"
        f"Platform fees: ?{stats['platform_fee_total']:,.2f}\n"
        f"Online collections: ?{stats['collected']:,.2f}\n"
        f"Refunds: ?{stats['refunded']:,.2f}"
    )


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=MAX_MESSAGES)


class FeedbackRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: Literal[
        "helpful", "unhelpful", "incorrect_answer", "incorrect_intent", "unanswered", "escalation"
    ]
    message: str | None = Field(default=None, max_length=500)
    feedback_id: UUID = Field(default_factory=uuid4)


FEEDBACK_REDACTIONS = [
    (re.compile(r"\b\d{4}[ -]?\d{4}[ -]?\d{4}\b"), "[AADHAAR]"),
    (re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[PAN]"),
    (re.compile(r"\b(?:\d[ -]?){13,19}\b"), "[CARD]"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "[EMAIL]"),
    (re.compile(r"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\d)"), "[PHONE]"),
    (re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b"), "[IFSC]"),
    (re.compile(r"\b\d{9,18}\b"), "[ACCOUNT]"),
    (re.compile(r"(?i)\b(otp|pin|cvv|password|passwd|pwd)\b\s*(is|:|=)?\s*\S+"), r"\1 [REDACTED]"),
    (re.compile(r"\beyJ[\w-]+\.[\w-]+\.[\w-]+\b"), "[JWT]"),
]


def _redact_feedback(text: str) -> str:
    """Remove secrets / PII before anything is logged or stored for review."""
    for rx, rep in FEEDBACK_REDACTIONS:
        text = rx.sub(rep, text)
    return text


def _require_supported_role(claims: dict) -> str:
    role = claims.get("role")
    if role not in SUPPORTED_ROLES:
        raise ApiError(403, "The assistant requires a customer, provider, or admin session.")
    return role


class WorkflowAction(BaseModel):
    model_config = ConfigDict(extra="forbid")

    type: Literal["confirm", "decline", "pick", "quick_intent"]
    token: str | None = Field(default=None, max_length=64)
    value: str | None = Field(default=None, max_length=64)


class WorkflowRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(default="", max_length=2000)
    conversation_id: str | None = Field(default=None, max_length=64)
    action: WorkflowAction | None = None


async def _assistant_reply(body: WorkflowRequest, token: str) -> dict:
    base = urlsplit(config.LUCKYSEVA_ASSISTANT_URL)
    if (base.scheme != "https" or not base.hostname or base.username or base.password
            or base.query or base.fragment):
        raise ApiError(503, "The LuckySeva Assistant is unavailable.", "ai_not_configured")
    try:
        async with httpx.AsyncClient(timeout=40, follow_redirects=False) as client:
            response = await client.post(
                f"{config.LUCKYSEVA_ASSISTANT_URL.rstrip('/')}/ai/chat",
                headers={"Authorization": f"Bearer {token}"},
                json=body.model_dump(exclude_none=True),
            )
    except httpx.TimeoutException:
        raise ApiError(504, "Lucky took too long to respond. Please try again.", "ai_timeout") from None
    except httpx.RequestError:
        raise ApiError(503, "Lucky is temporarily unavailable. Please try again.", "ai_unavailable") from None
    # The app already authenticated this session. An upstream failure must not log it out.
    if response.status_code == 401:
        raise ApiError(503, "Lucky is temporarily unavailable. Please try again.", "ai_unavailable")
    if response.status_code in (403, 429):
        raise ApiError(response.status_code, "Lucky couldn't complete this request. Please try again.")
    if not response.is_success:
        logger.warning("LuckySeva Assistant responded with HTTP %s", response.status_code)
        raise ApiError(503, "Lucky is temporarily unavailable. Please try again.", "ai_unavailable")
    try:
        result = response.json()
    except ValueError:
        result = None
    if not isinstance(result, dict) or not isinstance(result.get("conversation_id"), str):
        raise ApiError(502, "Lucky returned an invalid reply. Please try again.", "ai_invalid_response")
    reply = result.get("reply")
    if (not isinstance(reply, dict) or not isinstance(reply.get("text"), str)
            or not all(isinstance(reply.get(key), list) for key in ("cards", "quick_replies", "actions"))):
        raise ApiError(502, "Lucky returned an invalid reply. Please try again.", "ai_invalid_response")
    return result


@router.post("/workflow")
async def workflow(body: WorkflowRequest, claims: dict = Depends(get_claims), token: str | None = Depends(bearer)):
    if _require_supported_role(claims) == "admin":
        raise ApiError(403, "Use Admin Ask AI for platform questions.")
    if not token:
        raise ApiError(401, "Sign in to use Ask AI.")
    return await _assistant_reply(body, token)


ADMIN_SECTIONS = (
    (r"\b(refund|refunds)\b", "Refunds"),
    (r"\b(payout|payouts|withdrawals?)\b", "Payouts"),
    (r"\b(dispute|disputes)\b", "Disputes"),
    (r"\b(provider|providers|kyc|partner)\b", "Providers"),
    (r"\b(customer|customers)\b", "Customers"),
    (r"\b(booking|bookings)\b", "Bookings"),
    (r"\b(service|services|catalog)\b", "Services"),
    (r"\b(coupon|coupons)\b", "Coupons"),
)


@router.post("/chat")
async def chat(body: ChatRequest, claims: dict = Depends(get_claims), token: str | None = Depends(bearer)):
    role = _require_supported_role(claims)
    latest_question = next(
        (message.content.strip() for message in reversed(body.messages) if message.role == "user"), ""
    )
    if not latest_question:
        raise ApiError(422, "Please type your question.")
    if role == "admin":
        if ADMIN_OVERVIEW_REQUEST.search(latest_question):
            try:
                return {"reply": await run_in_threadpool(_admin_overview)}
            except Exception as exc:
                logger.warning("Assistant admin overview failed (type=%s)", type(exc).__name__)
                raise ApiError(503, "Platform overview is temporarily unavailable.", "overview_unavailable") from None
        for pattern, section in ADMIN_SECTIONS:
            if re.search(pattern, latest_question, re.IGNORECASE):
                return {"reply": f"Open {section} in the LuckySeva Admin Console to review records and available actions."}
        return {"reply": "Ask for a platform overview, or ask where to find bookings, providers, payouts, refunds, or disputes."}
    # Older app builds send a transcript. Forward the latest user turn only.
    if not token:
        raise ApiError(401, "Sign in to use Ask AI.")
    result = await _assistant_reply(WorkflowRequest(message=latest_question), token)
    return {"reply": result["reply"]["text"]}


@router.post("/feedback")
def feedback(body: FeedbackRequest, claims: dict = Depends(get_claims)):
    """Store a rating and optional redacted note from a verified app session."""
    role = _require_supported_role(claims)
    payload = {
        "id": str(body.feedback_id),
        "role": role,
        "kind": body.kind,
        "redacted_text": _redact_feedback(body.message or "")[:500] or None,
    }
    try:
        db().table("ai_feedback").upsert(payload, on_conflict="id", ignore_duplicates=True).execute()
    except Exception as exc:
        logger.warning("Assistant feedback write failed (type=%s)", type(exc).__name__)
        raise ApiError(503, "Feedback could not be saved. Please try again.", "feedback_unavailable") from None
    return {"ok": True}
