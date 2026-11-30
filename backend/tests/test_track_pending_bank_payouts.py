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
