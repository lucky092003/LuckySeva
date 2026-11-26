"""Compare staging booking details used by Customer and Partner invoice screens."""
import argparse
import json
import math
import os
import sys
from decimal import Decimal
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import UUID


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def verify(customer, partner, booking_id, total, payment):
    expected = {"id": str(booking_id), "status": "completed", "payment_status": "paid"}
    for role, row in (("customer", customer), ("partner", partner)):
        for field, value in expected.items():
            if row.get(field) != value:
                raise ValueError(f"{role} booking has an unexpected {field}")
        method = row.get("payment_method")
        allowed = {"cash"} if payment == "cash" else {"upi", "card", "netbanking", "wallet", "emi"}
        if method not in allowed or method != customer.get("payment_method"):
            raise ValueError(f"{role} booking has an unexpected payment_method")
        if Decimal(str(row["total_amount"])) != total:
            raise ValueError(f"{role} total differs from the expected checkout amount")
    for field in ("professional_id", "created_at", "base_price", "visit_fee",
                  "priority_fee", "discount_amount"):
        for role, row in (("customer", customer), ("partner", partner)):
            if row.get(field) is None:
                raise ValueError(f"{role} invoice is missing {field}")
        if customer[field] != partner[field]:
            raise ValueError(f"invoice inputs differ for {field}")
    for role, row in (("customer", customer), ("partner", partner)):
        base, visit, priority, discount = (
            float(row[field])
            for field in ("base_price", "visit_fee", "priority_fee", "discount_amount")
        )
        if not all(math.isfinite(value) for value in (base, visit, priority, discount)):
            raise ValueError(f"{role} invoice has non-finite line items")
        # Match the booking quote: round the subtotal before subtracting the discount.
        subtotal = round(base + visit + priority, 2)
        quoted_total = Decimal(str(round(subtotal - discount, 2)))
        if quoted_total != Decimal(str(row["total_amount"])):
            raise ValueError(f"{role} invoice line items do not add up to its total")
    if not customer.get("professional_id") or not customer.get("created_at"):
        raise ValueError("booking is missing its provider or invoice date")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("api", help="HTTPS staging API base URL")
    parser.add_argument("booking_id", type=UUID)
    parser.add_argument("total", type=Decimal, help="Expected INR total from checkout")
    parser.add_argument("payment", choices=("online", "cash", "paid"), help="Settled payment journey (paid is an alias for online)")
    args = parser.parse_args()
    url = urlsplit(args.api)
    if url.scheme != "https" or not url.hostname or url.username or url.query or url.fragment:
        parser.error("Supply an HTTPS staging API base URL")
    rows = []
    opener = build_opener(NoRedirect())
    for role in ("customer", "provider"):
        token = os.environ.get(f"QA_{role.upper()}_TOKEN")
        if not token:
            parser.error(f"Missing QA_{role.upper()}_TOKEN")
        endpoint = f"{args.api.rstrip('/')}/{role}/bookings/{args.booking_id}"
        req = Request(endpoint, headers={"Authorization": f"Bearer {token}"})
        with opener.open(req, timeout=60) as response:
            rows.append(json.load(response))
    verify(*rows, args.booking_id, args.total, args.payment)
    print("PASS: both roles see the completed booking and expected invoice inputs.")


if __name__ == "__main__":
    try:
        main()
    except (URLError, ValueError, TypeError, KeyError, ArithmeticError, TimeoutError) as error:
        sys.exit(f"FAIL: {error}")
