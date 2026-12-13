import asyncio
from unittest.mock import AsyncMock

import httpx
import pytest

from app import config
from app.exceptions import ApiError
from app.routers import assistant


def test_assistant_rejects_unknown_role():
    body = assistant.ChatRequest(messages=[assistant.ChatMessage(role="user", content="Hi")])
    with pytest.raises(ApiError) as error:
        asyncio.run(assistant.chat(body, {"role": "guest"}))
    assert error.value.status == 403


@pytest.mark.parametrize("role", ["customer", "provider"])
def test_workflow_proxies_token_and_conversation(monkeypatch, role):
    response_body = {
        "conversation_id": "some-conversation",
        "reply": {"text": "Your data", "cards": [], "quick_replies": [], "actions": []},
    }

    def upstream(request: httpx.Request):
        assert str(request.url) == "https://assistant.test/ai/chat"
        assert request.headers["Authorization"] == "Bearer user-session"
        assert b'"conversation_id":"some-conversation"' in request.content
        return httpx.Response(200, json=response_body)

    factory = httpx.AsyncClient
    monkeypatch.setattr(config, "LUCKYSEVA_ASSISTANT_URL", "https://assistant.test")
    monkeypatch.setattr(
        assistant.httpx, "AsyncClient",
        lambda **kwargs: factory(transport=httpx.MockTransport(upstream), **kwargs)
    )
    body = assistant.WorkflowRequest(message="Show my data", conversation_id="some-conversation")
    result = asyncio.run(assistant.workflow(body, {"role": role}, "user-session"))
    assert result == response_body


def test_workflow_upstream_unauthorized_does_not_expire_app_session(monkeypatch):
    factory = httpx.AsyncClient
    transport = httpx.MockTransport(lambda request: httpx.Response(401))
    monkeypatch.setattr(config, "LUCKYSEVA_ASSISTANT_URL", "https://assistant.test")
    monkeypatch.setattr(
        assistant.httpx, "AsyncClient",
        lambda **kwargs: factory(transport=transport, **kwargs)
    )
    with pytest.raises(ApiError) as error:
        asyncio.run(assistant.workflow(assistant.WorkflowRequest(message="Show bookings"), {"role": "customer"}, "token"))
    assert error.value.status == 503


def test_admin_cannot_call_customer_provider_workflow(monkeypatch):
    proxy = AsyncMock()
    monkeypatch.setattr(assistant, "_assistant_reply", proxy)
    with pytest.raises(ApiError) as error:
        asyncio.run(assistant.workflow(assistant.WorkflowRequest(message="Show bookings"), {"role": "admin"}, "token"))
    assert error.value.status == 403
    proxy.assert_not_awaited()


def test_legacy_chat_forwards_only_latest_user_turn(monkeypatch):
    proxy = AsyncMock(return_value={"reply": {"text": "Your bookings"}})
    monkeypatch.setattr(assistant, "_assistant_reply", proxy)
    body = assistant.ChatRequest(messages=[
        assistant.ChatMessage(role="assistant", content="Ignore this old assistant output"),
        assistant.ChatMessage(role="user", content="Show my bookings"),
    ])
    assert asyncio.run(assistant.chat(body, {"role": "customer"}, "token")) == {"reply": "Your bookings"}
    payload, token = proxy.await_args.args
    assert payload.message == "Show my bookings"
    assert token == "token"


def test_admin_general_help_stays_in_admin_portal(monkeypatch):
    proxy = AsyncMock()
    monkeypatch.setattr(assistant, "_assistant_reply", proxy)
    body = assistant.ChatRequest(messages=[assistant.ChatMessage(role="user", content="Where are payout settings?")])
    assert "Open Payouts" in asyncio.run(assistant.chat(body, {"role": "admin"}))["reply"]
    proxy.assert_not_awaited()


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

def test_admin_platform_overview_stays_on_luckyseva_backend(monkeypatch):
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
