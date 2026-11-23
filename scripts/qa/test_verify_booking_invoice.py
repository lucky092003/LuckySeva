import unittest
from decimal import Decimal
from uuid import UUID

from verify_booking_invoice import verify


class InvoiceInputTest(unittest.TestCase):
    def test_both_roles_must_supply_each_price_component(self):
        booking_id = UUID(int=1)
        row = dict(id=str(booking_id), status="completed", payment_status="paid",
                   total_amount=100, professional_id="assigned", created_at="2026-11-22",
                   base_price=100, visit_fee=0, priority_fee=0, discount_amount=0)
        verify(row, row.copy(), booking_id, Decimal("100"), "paid")
        for field in ("base_price", "visit_fee", "priority_fee", "discount_amount"):
            with self.subTest(field=field):
                incomplete = row.copy()
                del incomplete[field]
                with self.assertRaisesRegex(ValueError, field):
                    verify(incomplete, incomplete.copy(), booking_id, Decimal("100"), "paid")
