import unittest
from decimal import Decimal
from uuid import UUID

from verify_booking_invoice import verify


class InvoiceInputTest(unittest.TestCase):
    def test_both_roles_must_supply_each_price_component(self):
        booking_id = UUID(int=1)
        row = dict(id=str(booking_id), status="completed", payment_status="paid", payment_method="upi",
                   total_amount=100, professional_id="assigned", created_at="2026-11-22",
                   base_price=100, visit_fee=0, priority_fee=0, discount_amount=0)
        verify(row, row.copy(), booking_id, Decimal("100"), "paid")
        for field in ("base_price", "visit_fee", "priority_fee", "discount_amount"):
            with self.subTest(field=field):
                incomplete = row.copy()
                del incomplete[field]
                with self.assertRaisesRegex(ValueError, field):
                    verify(incomplete, incomplete.copy(), booking_id, Decimal("100"), "paid")


    def test_matching_invoices_must_add_up_to_checkout_total(self):
        booking_id = UUID(int=1)
        row = dict(id=str(booking_id), status="completed", payment_status="paid", payment_method="upi",
                   total_amount=500, professional_id="assigned", created_at="2026-11-22",
                   base_price=100, visit_fee=0, priority_fee=0, discount_amount=0)
        with self.assertRaisesRegex(ValueError, "line items"):
            verify(row, row.copy(), booking_id, Decimal("500"), "online")

        row.update(total_amount=Decimal("115.25"), visit_fee=10, priority_fee=10, discount_amount=Decimal("4.75"))
        verify(row, row.copy(), booking_id, Decimal("115.25"), "online")

    def test_rounds_raw_fee_like_checkout(self):
        booking_id = UUID(int=1)
        row = dict(id=str(booking_id), status="completed", payment_status="paid", payment_method="upi",
                   total_amount=100, professional_id="assigned", created_at="2026-11-22",
                   base_price=100, visit_fee=0.001, priority_fee=0, discount_amount=0)
        verify(row, row.copy(), booking_id, Decimal("100.00"), "online")

    def test_settled_cash_is_distinct_from_online_payment(self):
        booking_id = UUID(int=1)
        cash = dict(id=str(booking_id), status="completed", payment_status="paid",
                    payment_method="cash", total_amount=100, professional_id="assigned",
                    created_at="2026-11-22", base_price=100, visit_fee=0,
                    priority_fee=0, discount_amount=0)
        online = dict(cash, payment_method="card")
        verify(cash, cash.copy(), booking_id, Decimal("100"), "cash")
        verify(online, online.copy(), booking_id, Decimal("100"), "online")
        for customer, partner, journey in [
            (cash, cash, "online"), (online, online, "cash"), (online, cash, "online"),
            (online, dict(online, payment_method="upi"), "online"),
            (cash, dict(cash, payment_status="cash"), "cash"),
        ]:
            with self.subTest(journey=journey, partner=partner), self.assertRaises(ValueError):
                verify(customer, partner, booking_id, Decimal("100"), journey)
