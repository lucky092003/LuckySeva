from types import SimpleNamespace

import pytest

from app.exceptions import ApiError
from app.routers import admin


def test_generic_setting_rejects_password_before_db_write():
    with pytest.raises(ApiError, match="password change form"):
        admin.set_setting({"key": "admin_password", "value": "example"})


def test_admin_http_route_cannot_request_bootstrap():
    with pytest.raises(ApiError, match="current password"):
        admin.change_password({"new_password": "new test credential"})


def test_rotation_rejection_is_not_reported_as_success(monkeypatch):
    def rpc(name, args):
        assert name == "rotate_admin_password"
        assert args == {"p_current": "old", "p_new": "new test credential"}
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=False))

    monkeypatch.setattr(admin, "db", lambda: SimpleNamespace(rpc=rpc))
    with pytest.raises(ApiError, match="Check the current password"):
        admin.change_password({"current_password": "old", "new_password": "new test credential"})


def test_throttled_admin_login_skips_password_verification():
    from unittest.mock import MagicMock

    from app.routers.auth import verify_admin

    client = MagicMock()
    client.table.return_value.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value = None
    client.rpc.return_value.execute.return_value.data = False
    with pytest.raises(ApiError, match="Too many admin sign-in attempts"):
        verify_admin(client, "admin", "test password")
    client.rpc.assert_called_once_with("reserve_admin_login_attempt", {})


def test_oversized_admin_password_skips_database():
    from unittest.mock import Mock

    from app.routers.auth import verify_admin

    client = Mock()
    assert not verify_admin(client, "admin", "x" * 1025)
    assert not client.mock_calls
