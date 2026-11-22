import sys
from pathlib import Path
from unittest.mock import Mock
from uuid import UUID

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.exceptions import ApiError  # noqa: E402
from app.routers import admin, provider  # noqa: E402


def test_ticket_owner_comes_from_session(monkeypatch):
    table = Mock()
    monkeypatch.setattr(provider, "db", lambda: table)
    query = table.table.return_value
    query.insert.return_value.execute.return_value.data = [{"id": "ticket"}]
    result = provider.create_ticket(
        {"message": "  Please help  ", "professional_id": "another"},
        {"professional_id": "mine"},
    )
    table.table.assert_called_once_with("provider_support_tickets")
    query.insert.assert_called_once_with({"professional_id": "mine", "message": "Please help"})
    assert result["id"] == "ticket"


def test_ticket_history_filters_by_professional(monkeypatch):
    db = Mock()
    monkeypatch.setattr(provider, "db", lambda: db)
    query = db.table.return_value.select.return_value
    query.eq.return_value.order.return_value.execute.return_value.data = []
    assert provider.tickets({"professional_id": "mine"}) == []
    query.eq.assert_called_once_with("professional_id", "mine")


@pytest.mark.parametrize("body", [{}, {"message": " "}, {"message": 42}])
def test_empty_ticket_rejected_before_write(body):
    with pytest.raises(ApiError):
        provider.create_ticket(body, {"professional_id": "mine"})


def test_staff_reply_only_updates_open_request(monkeypatch):
    db = Mock()
    monkeypatch.setattr(admin, "db", lambda: db)
    table = db.table.return_value
    update = table.update.return_value
    pending = update.eq.return_value
    pending.eq.return_value.execute.return_value.data = [{"status": "replied"}]
    ticket_id = UUID("e79b1b1a-5470-49f7-8f9c-b487271dc42f")

    assert admin.reply_to_provider_support_ticket(ticket_id, {"reply": "  Please call us. "}) == {"ok": True}
    table.update.assert_called_once_with({"reply": "Please call us.", "status": "replied"})
    update.eq.assert_called_once_with("id", str(ticket_id))
    pending.eq.assert_called_once_with("status", "open")
