from types import SimpleNamespace

import pytest

from app.render_schema import verify_render_schema


def test_missing_schema_blocks_startup():
    def missing(*_):
        raise RuntimeError("missing function")

    with pytest.raises(RuntimeError, match="missing function"):
        verify_render_schema(SimpleNamespace(rpc=missing))


def test_probe_does_not_target_a_booking():
    def rpc(name, args):
        if name in {
            "accept_provider_booking",
            "commit_customer_checkout",
            "complete_booking_refund",
            "ensure_razorpay_checkout_order",
            "record_cancelled_capture",
            "reserve_provider_payout",
        }:
            assert all(value is None for value in args.values())
            return SimpleNamespace(execute=lambda: SimpleNamespace(data=None))
        if name in {"decline_provider_booking", "transition_provider_booking"}:
            assert args["p_booking_id"] is None
        if name == "transition_provider_booking":
            return SimpleNamespace(execute=lambda: SimpleNamespace(data=None))
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=name in {"admin_login_limiter_v1_ready", "admin_login_client_limits_ready", "professionals_access_is_restricted", "catalog_coordinate_index_ready", "booking_slot_guard_ready"}))

    from unittest.mock import MagicMock

    client = MagicMock()
    client.rpc = rpc
    verify_render_schema(client)
    client.table.assert_any_call("booking_declines")
    client.table.assert_any_call("bookings")


def test_rpc_present_but_decline_relation_missing():
    from unittest.mock import MagicMock

    client = MagicMock()
    client.rpc.return_value.execute.return_value.data = False
    def table(name):
        if name == "booking_declines":
            raise RuntimeError("missing booking_declines")
        return MagicMock()

    client.table.side_effect = table
    with pytest.raises(RuntimeError, match="missing booking_declines"):
        verify_render_schema(client)



@pytest.mark.parametrize("probe_exists", [False, True])
def test_credential_only_or_incomplete_limiter_schema_blocks_startup(probe_exists):
    from unittest.mock import MagicMock

    client = MagicMock()

    def rpc(name, args):
        if name == "admin_login_limiter_v1_ready" and not probe_exists:
            raise RuntimeError("missing admin_login_limiter_v1_ready")
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=False))

    client.rpc.side_effect = rpc
    with pytest.raises(RuntimeError, match="admin_login_limiter"):
        verify_render_schema(client)
    client.rpc.assert_any_call("verify_admin_password", {"p_password": None})
    client.rpc.assert_any_call("admin_login_limiter_v1_ready", {})
