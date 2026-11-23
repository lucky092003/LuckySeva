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
        if name == "decline_provider_booking":
            assert args["p_booking_id"] is None
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=False))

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
