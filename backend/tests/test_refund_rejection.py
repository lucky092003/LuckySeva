import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app import ledger
from app.exceptions import ApiError


class RefundRejectionTests(unittest.TestCase):
    def setUp(self):
        self.client = Mock()
        self.table = self.client.table.return_value
        self.update = self.table.update.return_value
        self.update.eq.return_value = self.update
        self.update.is_.return_value = self.update
        self.read = self.table.select.return_value.eq.return_value.maybe_single.return_value
        self.write = self.update.select.return_value.maybe_single.return_value
        self.db = patch.object(ledger, "db", return_value=self.client)
        self.notify = patch.object(ledger, "insert_notification")
        self.db.start()
        self.notification = self.notify.start()
        self.addCleanup(self.db.stop)
        self.addCleanup(self.notify.stop)

    def set_refund(self, status, reference=None):
        row = {"id": "refund-1", "status": status, "gateway_refund_id": reference}
        self.read.execute.return_value = SimpleNamespace(data=row)
        return row

    def test_gateway_refund_cannot_be_rejected(self):
        self.set_refund("pending", "rfnd_pending")
        with self.assertRaises(ApiError) as error:
            ledger.reject_refund("refund-1", "Declined")
        self.assertEqual(error.exception.status, 409)
        self.table.update.assert_not_called()
        self.notification.assert_not_called()

    def test_repeated_rejection_has_no_side_effects(self):
        row = self.set_refund("rejected")
        self.assertEqual(ledger.reject_refund("refund-1", "Already reviewed"), row)
        self.table.update.assert_not_called()
        self.notification.assert_not_called()

    def test_update_stops_if_gateway_reference_or_status_changed(self):
        self.set_refund("pending")
        self.write.execute.return_value = None
        with self.assertRaises(ApiError) as error:
            ledger.reject_refund("refund-1", "Declined")
        self.assertEqual(error.exception.status, 409)
        self.update.eq.assert_any_call("status", "pending")
        self.update.is_.assert_called_once_with("gateway_refund_id", "null")
        self.notification.assert_not_called()

    def test_refund_without_reference_can_be_rejected(self):
        row = self.set_refund("failed", "")
        result = dict(row, status="rejected")
        self.write.execute.return_value = SimpleNamespace(data=result)
        self.assertEqual(ledger.reject_refund("refund-1", "Declined"), result)
        self.update.eq.assert_any_call("status", "failed")
        self.update.eq.assert_any_call("gateway_refund_id", "")
        self.notification.assert_called_once()
