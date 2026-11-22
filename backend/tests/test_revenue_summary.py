from types import SimpleNamespace

from app.routers import admin


def test_revenue_projects_payment_fields_and_keeps_gross_collections(monkeypatch):
    class Bookings:
        def select(self, projection):
            fields = [field.strip() for field in projection.split(",")]
            rows = [
                {"payment_status": status, "total_amount": total, "refund_amount": refund}
                for status, total, refund in [
                    ("partially_refunded", 1000, 200), ("refunded", 300, 300),
                    ("paid", 150, 0), ("pending", 800, 0), ("cash", 500, 0),
                ]
            ]
            data = [{field: row.get(field) for field in fields} for row in rows]
            return SimpleNamespace(execute=lambda: SimpleNamespace(data=data))

    monkeypatch.setattr(admin, "_float_setting", lambda *_: 18)
    summary = admin.revenue_summary(SimpleNamespace(table=lambda _: Bookings()))
    assert summary["collected"] == 1450
    assert summary["refunded"] == 500
    assert summary["gmv"] == 2750
