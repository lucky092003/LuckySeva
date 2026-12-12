import asyncio
import base64
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest
from pydantic import ValidationError
from starlette.requests import Request

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import config
from app.exceptions import ApiError
from app.routers import assistant


class FakeInteractions:
    def __init__(self, result, captured):
        self.result = result
        self.captured = captured

    async def create(self, **kwargs):
        self.captured["request"] = kwargs
        return self.result


class FakeGeminiClient:
    def __init__(self, api_key, result, captured):
        captured["api_key"] = api_key
        self.aio = SimpleNamespace(
            interactions=FakeInteractions(result, captured),
            aclose=self._aclose,
        )

    async def _aclose(self):
        return None


def patch_gemini(monkeypatch: pytest.MonkeyPatch, output_text: str, captured: dict) -> None:
    def create_client(api_key):
        return FakeGeminiClient(api_key, SimpleNamespace(output_text=output_text), captured)

    monkeypatch.setattr(assistant.genai, "Client", create_client)


def test_assistant_requires_a_backend_api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(config, "AI_API_KEY", "")
    request = assistant.ChatRequest(messages=[assistant.ChatMessage(role="user", content="Hi")])

    with pytest.raises(ApiError) as error:
        asyncio.run(assistant.chat(request, {"role": "customer"}))

    assert error.value.status == 503
    assert error.value.code == "ai_not_configured"


def test_assistant_rejects_unknown_role(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(config, "AI_API_KEY", "test-key")
    request = assistant.ChatRequest(messages=[assistant.ChatMessage(role="user", content="Hi")])

    with pytest.raises(ApiError) as error:
        asyncio.run(assistant.chat(request, {"role": "guest"}))

    assert error.value.status == 403


def test_chat_message_has_a_length_limit() -> None:
    with pytest.raises(ValidationError):
        assistant.ChatRequest(messages=[assistant.ChatMessage(role="user", content="x" * 2001)])


@pytest.mark.parametrize(
    ("role", "role_prompt"),
    [("customer", "user is a customer"), ("provider", "user is a service provider")],
)
def test_chat_uses_gemini_interactions_and_role_prompt(
    monkeypatch: pytest.MonkeyPatch, role: str, role_prompt: str
) -> None:
    monkeypatch.setattr(config, "AI_API_KEY", "server-only-test-key")
    monkeypatch.setattr(config, "AI_MODEL", "gemini-test-model")
    captured: dict = {}
    patch_gemini(monkeypatch, "Hello from Lucky", captured)
    request = assistant.ChatRequest(
        messages=[
            assistant.ChatMessage(role="user", content="Can you help?"),
            assistant.ChatMessage(role="assistant", content="Of course."),
        ]
    )

    result = asyncio.run(assistant.chat(request, {"role": role}))

    interaction_request = captured["request"]
    assert result == {"reply": "Hello from Lucky"}
    assert captured["api_key"] == "server-only-test-key"
    assert interaction_request["model"] == "gemini-test-model"
    assert interaction_request["store"] is False
    assert role_prompt in interaction_request["system_instruction"]
    speaker = "Customer" if role == "customer" else "Provider"
    assert f"{speaker}: Can you help?" in interaction_request["input"]
    assert "Lucky: Of course." in interaction_request["input"]


@pytest.mark.parametrize(
    ("content_type", "expected_mime_type"),
    [
        ("audio/webm;codecs=opus", "audio/webm"),
        ("audio/mp4;codecs=mp4a.40.2", "audio/m4a"),
    ],
)
def test_voice_transcription_normalizes_browser_audio_types(
    monkeypatch: pytest.MonkeyPatch, content_type: str, expected_mime_type: str
) -> None:
    monkeypatch.setattr(config, "AI_API_KEY", "server-only-test-key")
    monkeypatch.setattr(config, "AI_MODEL", "gemini-test-model")
    captured: dict = {}
    patch_gemini(monkeypatch, "Please help me book a plumber.", captured)

    async def receive():
        return {"type": "http.request", "body": b"fake-audio-data", "more_body": False}

    request = Request(
        {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": "POST",
            "scheme": "http",
            "path": "/assistant/transcribe",
            "raw_path": b"/assistant/transcribe",
            "query_string": b"",
            "headers": [(b"content-type", content_type.encode())],
            "client": ("127.0.0.1", 1234),
            "server": ("testserver", 80),
        },
        receive,
    )

    result = asyncio.run(assistant.transcribe(request, {"role": "customer"}))

    audio_part = captured["request"]["input"][1]
    assert result == {"text": "Please help me book a plumber."}
    assert captured["api_key"] == "server-only-test-key"
    assert captured["request"]["model"] == "gemini-test-model"
    assert captured["request"]["store"] is False
    assert audio_part["mime_type"] == expected_mime_type
    assert base64.b64decode(audio_part["data"]) == b"fake-audio-data"


@pytest.mark.parametrize("content_type", ["application/octet-stream", "audio/unknown"])
def test_voice_transcription_rejects_unsupported_audio_types(content_type: str) -> None:
    assert assistant._normalize_audio_mime_type(content_type) is None


def test_feedback_sanitizes_note_and_preserves_retry_id(monkeypatch: pytest.MonkeyPatch) -> None:
    from unittest.mock import Mock

    client = Mock()
    monkeypatch.setattr(assistant, "db", lambda: client)
    feedback_id = "12345678-1234-4000-8000-123456789abc"
    body = assistant.FeedbackRequest(
        kind="unhelpful", message="OTP 123456. Email test@example.com", feedback_id=feedback_id
    )

    assert assistant.feedback(body, {"role": "customer", "phone": "9876543210"}) == {"ok": True}
    client.table.assert_called_once_with("ai_feedback")
    client.table.return_value.upsert.assert_called_once_with(
        {
            "id": feedback_id,
            "role": "customer",
            "kind": "unhelpful",
            "redacted_text": "OTP [REDACTED] Email [EMAIL]",
        },
        on_conflict="id",
        ignore_duplicates=True,
    )
    client.table.return_value.upsert.return_value.execute.assert_called_once_with()


def test_feedback_rejects_unknown_role_and_reports_storage_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    from unittest.mock import Mock

    client = Mock()
    monkeypatch.setattr(assistant, "db", lambda: client)
    body = assistant.FeedbackRequest(kind="helpful")

    with pytest.raises(ApiError) as forbidden:
        assistant.feedback(body, {"role": "guest"})
    assert forbidden.value.status == 403
    client.table.assert_not_called()

    client.table.return_value.upsert.return_value.execute.side_effect = RuntimeError("db offline")
    with pytest.raises(ApiError) as unavailable:
        assistant.feedback(body, {"role": "provider"})
    assert unavailable.value.status == 503

@pytest.mark.parametrize("role", ["customer", "provider"])
def test_non_admin_chat_does_not_read_platform_totals(monkeypatch, role):
    def unavailable():
        pytest.fail("non-admin requested platform totals")

    async def canned_reply(**_):
        return SimpleNamespace(output_text="Please use your portal.")

    monkeypatch.setattr(config, "AI_API_KEY", "test-key")
    monkeypatch.setattr(assistant.admin, "dashboard_totals", unavailable)
    monkeypatch.setattr(assistant, "_create_interaction", canned_reply)
    body = assistant.ChatRequest(messages=[assistant.ChatMessage(role="user", content="Summarize platform activity")])
    assert asyncio.run(assistant.chat(body, {"role": role})) == {"reply": "Please use your portal."}


def test_admin_platform_overview_stays_on_luckyseva_backend(monkeypatch):
    monkeypatch.setattr(config, "AI_API_KEY", "")
    monkeypatch.setattr(assistant.admin, "dashboard_totals", lambda: {
        "bookings": 10, "customers": 8, "providers": 4, "reviews": 3,
        "gmv": 5000, "platform_fee_total": 500, "collected": 4200, "refunded": 50,
        "recent_bookings": [{"customer_phone": "9876543210"}],
    })
    body = assistant.ChatRequest(messages=[assistant.ChatMessage(role="user", content="Summarize platform activity")])
    reply = asyncio.run(assistant.chat(body, {"role": "admin"}))["reply"]
    assert "Bookings: 10" in reply
    assert "Platform fees: ?500.00" in reply
    assert "9876543210" not in reply


def test_admin_chat_does_not_forward_prior_overview(monkeypatch):
    monkeypatch.setattr(config, "AI_API_KEY", "test-key")

    async def canned_reply(**kwargs):
        assert kwargs["input"] == "Admin: Where are payout settings?"
        return SimpleNamespace(output_text="Open Payouts.")

    monkeypatch.setattr(assistant, "_create_interaction", canned_reply)
    body = assistant.ChatRequest(messages=[
        assistant.ChatMessage(role="assistant", content="Platform fees: ?500.00"),
        assistant.ChatMessage(role="user", content="Where are payout settings?"),
    ])
    assert asyncio.run(assistant.chat(body, {"role": "admin"})) == {"reply": "Open Payouts."}
