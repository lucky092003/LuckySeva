"""Role-aware Gemini Interactions API for customer/provider chat and voice."""

import base64
import logging
import re
from typing import Literal
from uuid import UUID, uuid4

import httpx
from fastapi import APIRouter, Depends, Request
from google import genai
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from .. import config
from ..db import db
from ..dependencies import get_claims
from ..exceptions import ApiError
from . import admin

logger = logging.getLogger(__name__)
router = APIRouter()

MAX_MESSAGES = 16
MAX_AUDIO_BYTES = 8 * 1024 * 1024
AI_TIMEOUT_SECONDS = 40
SUPPORTED_AUDIO_MIME_TYPES = {
    "audio/aac",
    "audio/aiff",
    "audio/alaw",
    "audio/flac",
    "audio/l16",
    "audio/m4a",
    "audio/mp3",
    "audio/mpeg",
    "audio/mulaw",
    "audio/ogg",
    "audio/opus",
    "audio/wav",
    "audio/webm",
}
AUDIO_MIME_ALIASES = {"audio/mp4": "audio/m4a", "audio/x-wav": "audio/wav"}

COMMON_INSTRUCTIONS = """You are LuckySeva's helpful home-services assistant.
Reply in the language used by the user, including Hindi or Hinglish. Keep answers
clear, friendly, and concise. Never ask for passwords, OTPs, UPI PINs, card
details, or other secrets. You cannot view or change a user's live bookings,
payments, refunds, or account; do not claim that you performed an action. Guide
the user to the relevant screen instead. Only report live figures supplied by
the server for this request. Do not invent service prices, provider availability,
or account-specific facts. If unsure, say so."""

ROLE_INSTRUCTIONS = {
    "customer": """The user is a customer. Stay within the customer experience. Help them understand services, booking,
addresses, tracking, payments, cancellations, and support. For actions, explain
where they can do it in the LuckySeva app rather than pretending to do it.""",
    "provider": """The user is a service provider. Stay within the Partner app. Help with incoming requests,
booking workflow, location sharing, service availability, profile, and earnings.
Do not accept/decline jobs or change provider/account data; direct them to the
relevant Partner app screen.""",
    "admin": """The user is a LuckySeva administrator. Help with platform operations
across customer and provider workflows. Direct users to the Admin Console for
individual records and actions. Never claim to approve or change anything.""",
}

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
    if role not in ROLE_INSTRUCTIONS:
        raise ApiError(403, "The assistant requires a customer, provider, or admin session.")
    return role


def _require_api_key() -> str:
    if not config.AI_API_KEY:
        raise ApiError(
            503,
            "The AI assistant is not configured yet. Add AI_API_KEY to the backend environment.",
            "ai_not_configured",
        )
    return config.AI_API_KEY


def _normalize_audio_mime_type(content_type: str) -> str | None:
    """Return a Gemini-supported audio MIME type, dropping browser codec parameters."""
    mime_type = content_type.split(";", 1)[0].strip().lower()
    mime_type = AUDIO_MIME_ALIASES.get(mime_type, mime_type)
    return mime_type if mime_type in SUPPORTED_AUDIO_MIME_TYPES else None


async def _create_interaction(**kwargs):
    """Call Gemini without persisting chat content in Google's interaction store."""
    client = genai.Client(api_key=_require_api_key())
    try:
        return await client.aio.interactions.create(
            model=config.AI_MODEL,
            store=False,
            timeout=AI_TIMEOUT_SECONDS,
            **kwargs,
        )
    finally:
        await client.aio.aclose()


def _upstream_error(exc: Exception, operation: str) -> ApiError:
    upstream_status = getattr(exc, "status", None)
    upstream_code = getattr(exc, "code", None)
    logger.warning(
        "Gemini %s request failed (type=%s, status=%s, code=%s)",
        operation,
        type(exc).__name__,
        upstream_status,
        upstream_code,
    )
    if upstream_status == 429 or upstream_code == 429 or upstream_code == "RESOURCE_EXHAUSTED":
        return ApiError(503, "Lucky is busy right now. Please try again shortly.", "ai_rate_limited")
    if isinstance(exc, (TimeoutError, httpx.TimeoutException)):
        return ApiError(504, "Lucky took too long to respond. Please try again.", "ai_timeout")
    return ApiError(502, "Lucky is temporarily unavailable. Please try again.", "ai_unavailable")


@router.post("/chat")
async def chat(body: ChatRequest, claims: dict = Depends(get_claims)):
    role = _require_supported_role(claims)

    # Use a stateless transcript as one user input. This avoids retaining user
    # chats at the provider and avoids dropping Gemini's internal interaction steps.
    speaker = role.capitalize()
    transcript = "\n".join(
        f"{speaker if message.role == 'user' else 'Lucky'}: {message.content.strip()}"
        for message in body.messages
    )
    if any(not message.content.strip() for message in body.messages):
        raise ApiError(422, "Messages cannot be empty.")

    latest_question = next(
        (message.content for message in reversed(body.messages) if message.role == "user"), ""
    )
    if role == "admin" and ADMIN_OVERVIEW_REQUEST.search(latest_question):
        try:
            return {"reply": await run_in_threadpool(_admin_overview)}
        except Exception as exc:
            logger.warning("Assistant admin overview failed (type=%s)", type(exc).__name__)
            raise ApiError(503, "Platform overview is temporarily unavailable.", "overview_unavailable") from None

    _require_api_key()
    instructions = f"{COMMON_INSTRUCTIONS}\n\n{ROLE_INSTRUCTIONS[role]}"
    if role == "admin":
        # An earlier admin reply can contain totals. Send only the current question.
        transcript = f"Admin: {latest_question.strip()}"
    try:
        interaction = await _create_interaction(
            input=transcript,
            system_instruction=instructions,
            # Gemini 3.8 Flash rejects deprecated sampling controls such as
            # temperature; keep only the supported output limit.
            generation_config={"max_output_tokens": 500},
        )
    except Exception as exc:
        raise _upstream_error(exc, "chat") from exc

    reply = interaction.output_text
    if not isinstance(reply, str) or not reply.strip():
        raise ApiError(502, "Lucky returned an empty response. Please try again.", "ai_empty_response")
    return {"reply": reply.strip()}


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


@router.post("/transcribe")
async def transcribe(request: Request, claims: dict = Depends(get_claims)):
    """Transcribe a short raw audio recording through Gemini Interactions."""
    _require_supported_role(claims)
    _require_api_key()

    mime_type = _normalize_audio_mime_type(request.headers.get("content-type", ""))
    if mime_type is None:
        raise ApiError(415, "Please record an audio message and try again.", "audio_type_invalid")

    audio = bytearray()
    async for chunk in request.stream():
        audio.extend(chunk)
        if len(audio) > MAX_AUDIO_BYTES:
            raise ApiError(413, "Voice messages must be 8 MB or smaller.", "audio_too_large")
    if not audio:
        raise ApiError(400, "The voice recording was empty. Please try again.", "audio_empty")

    audio_input = [
        {"type": "text", "text": "Generate a transcript of the speech. Return only the words spoken."},
        {
            "type": "audio",
            "data": base64.b64encode(audio).decode("ascii"),
            "mime_type": mime_type,
        },
    ]
    try:
        interaction = await _create_interaction(input=audio_input)
    except Exception as exc:
        raise _upstream_error(exc, "voice transcription") from exc

    text = interaction.output_text
    if not isinstance(text, str) or not text.strip():
        raise ApiError(502, "No speech was detected. Please try again.", "ai_no_speech")
    return {"text": text.strip()}
