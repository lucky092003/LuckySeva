from app import payouts


def test_updated_upi_uses_matching_fund_account(monkeypatch):
    monkeypatch.setattr(payouts, "transfer_configured", lambda: True)
    monkeypatch.setattr(payouts, "RAZORPAYX_ACCOUNT_NUMBER", "test")
    def call(method, path, body, headers):
        if path.startswith("/contacts"):
            return {"items": [{"id": "contact"}]}
        if path.startswith("/fund_accounts"):
            return {"items": [{"id": ref, "account_type": "vpa", "vpa": {"address": address}}
                              for ref, address in [("old", "old@test"), ("new", "new@test")]]}
        assert body["fund_account_id"] == "new"
        return {"id": "pout_test", "status": "processed"}
    monkeypatch.setattr(payouts, "_gateway_call", call)
    assert payouts.execute_payout({"bank_upi_id": "new@test"}, 500)["status"] == "completed"
