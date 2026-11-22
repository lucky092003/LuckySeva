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

    verify_render_schema(SimpleNamespace(rpc=rpc))
