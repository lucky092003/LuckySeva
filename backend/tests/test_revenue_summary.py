from types import SimpleNamespace

from app.routers import admin


def test_revenue_projects_payment_fields_and_keeps_gross_collections(monkeypatch):
    class Bookings:
        def select(self, projection):
            assert "payments(method,status)" in projection
            fields = [field.strip() for field in projection.replace("payments(method,status)", "payments").split(",")]
            rows = [
                {"payment_method": method, "payment_status": status, "total_amount": total, "refund_amount": refund}
                for method, status, total, refund in [
                    ("upi", "partially_refunded", 1000, 200), ("card", "refunded", 300, 300),
                    ("wallet", "paid", 150, 0), ("upi", "pending", 800, 0), ("cash", "cash", 500, 0),
                    ("cash", "paid", 500, 0),
                ]
            ]
            # Older webhook-first bookings kept their initial cash method.
            for method, status in [("upi", "paid"), ("card", "refunded"), ("upi", "failed")]:
                rows.append({
                    "payment_method": "cash", "payment_status": "paid", "total_amount": 200,
                    "payments": [{"method": method, "status": status}],
                })
            rows.append({
                "payment_method": "cash", "payment_status": "refund_pending", "total_amount": 250,
                "payments": [{"method": "upi", "status": "paid"}],
            })
            for idx, row in enumerate(rows, 1):
                row["id"] = idx
            self.data = [{field: row.get(field) for field in fields} for row in rows]
            return self

        def order(self, column):
            assert column == "id"
            return self

        def limit(self, _size):
            return self

        def gt(self, column, after):
            self.data = [row for row in self.data if row[column] > after]
            return self

        def execute(self):
            # Simulate a server configured with a smaller cap than the request.
            return SimpleNamespace(data=self.data[:2])

    monkeypatch.setattr(admin, "_float_setting", lambda *_: 18)
    summary = admin.revenue_summary(SimpleNamespace(table=lambda _: Bookings()))
    assert summary["collected"] == 2100
    assert summary["refunded"] == 500
    assert summary["gmv"] == 4100
