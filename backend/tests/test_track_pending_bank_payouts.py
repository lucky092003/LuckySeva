from app import payouts


def test_pending_gateway_transfer_waits_for_final_status(monkeypatch):
    monkeypatch.setattr(payouts, "transfer_configured", lambda: True)
    monkeypatch.setattr(payouts, "RAZORPAYX_ACCOUNT_NUMBER", "test")
    def call(method, path, body, headers):
        if path.startswith("/contacts"):
            return {"items": [{"id": "contact"}]}
        if path.startswith("/fund_accounts"):
            return {"items": [{"id": "fund", "account_type": "vpa", "vpa": {"address": "a@test"}}]}
        return {"id": "pout_test", "status": "queued" if method == "post" else "processed"}
    monkeypatch.setattr(payouts, "_gateway_call", call)
    result = payouts.execute_payout({"bank_upi_id": "a@test"}, 500)
    assert result["status"] == "approved"
    assert payouts.pending_transfer_outcome(result["reference"]) == "completed"


def test_reconcile_existing_approved_payout_with_missing_marker(monkeypatch):
    from unittest.mock import MagicMock
    from app import ledger

    client = MagicMock()
    row = {"id": "p", "status": "approved", "settlement_ref": "pout_test", "via_gateway": False}
    monkeypatch.setattr(payouts, "pending_transfer_outcome", lambda ref: "completed" if ref == "pout_test" else None)
    ledger.refresh_pending_transfers(client, [row])
    assert row["status"] == "completed"
    assert row["settled_at"]


def test_settlement_persists_gateway_reference_and_marker_in_one_write(monkeypatch):
    from unittest.mock import MagicMock
    from app import ledger

    client = MagicMock()
    rows = iter([{"status": "requested"}, {"id": "p", "status": "approved"}])
    monkeypatch.setattr(ledger, "one", lambda _: next(rows))
    monkeypatch.setattr(ledger, "db", lambda: client)
    ledger.settle_payout("p", status="approved", reference="pout_test",
                         transfer_result={"method": "UPI", "via_gateway": True})
    patch = client.table.return_value.update.call_args.args[0]
    assert (patch["status"], patch["settlement_ref"], patch["via_gateway"]) == ("approved", "pout_test", True)
