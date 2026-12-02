from unittest.mock import MagicMock

from app import ledger


def test_auto_refund_enters_settlement_as_pending(monkeypatch):
    client = MagicMock()
    refunds = client.table.return_value
    reads = iter([None, {"id": "r", "status": "pending"}])
    monkeypatch.setattr(ledger, "one", lambda _: next(reads))
    monkeypatch.setattr(ledger, "db", lambda: client)
    monkeypatch.setattr(ledger, "successful_payment", lambda *_: {"id": "p"})
    monkeypatch.setattr(ledger, "refundable_amount", lambda *_: 500)
    monkeypatch.setattr(ledger, "_within_auto_window", lambda *_: True)
    settle = MagicMock(return_value={"id": "r", "status": "completed"})
    monkeypatch.setattr(ledger, "approve_refund", settle)
    result = ledger.request_refund({"id": "b"}, "cancelled", source="auto")
    assert refunds.insert.call_args_list[0].args[0]["status"] == "pending"
    assert settle.call_args.args[0]["status"] == "pending"
    assert result["status"] == "completed"
