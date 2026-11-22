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
