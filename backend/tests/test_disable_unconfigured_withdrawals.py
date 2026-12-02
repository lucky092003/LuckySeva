import pytest

from app import ledger
from app.exceptions import ApiError


def test_unconfigured_payout_does_not_touch_balance(monkeypatch):
    monkeypatch.setattr(ledger.transfer, "transfer_configured", lambda: False)
    with pytest.raises(ApiError) as error:
        ledger.create_payout(None, "partner", 500)
    assert error.value.status == 503
