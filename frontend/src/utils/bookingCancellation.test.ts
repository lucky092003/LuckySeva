import { expect, it } from 'vitest';
import { bookingCancellationMessage } from './bookingCancellation';

it.each(['cash', 'pending'] as const)('does not promise a refund for a %s booking', (payment_status) => {
  expect(bookingCancellationMessage({ service_name: 'Tap repair', payment_status, professional_id: null }))
    .toBe('Your Tap repair booking will be cancelled.');
});

it.each(['paid', 'refund_pending', 'partially_refunded'] as const)('points %s bookings to refund status', (payment_status) => {
  expect(bookingCancellationMessage({ service_name: 'Tap repair', payment_status, professional_id: null }))
    .toContain('Check Refunds after cancellation for updates on any refund.');
});

it('explains that an assigned professional will be informed', () => {
  expect(bookingCancellationMessage({
    service_name: 'Tap repair',
    payment_status: 'cash',
    professional_id: 'assigned-professional',
  })).toBe('Your Tap repair booking will be cancelled. The professional will be informed.');
});
