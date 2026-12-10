import { expect, it } from 'vitest';
import { bookingCancellationMessage } from './bookingCancellation';

it.each(['cash', 'pending'] as const)('does not promise a refund for a %s booking', (payment_status) => {
  expect(bookingCancellationMessage({ service_name: 'Tap repair', payment_status }))
    .toBe('Your Tap repair booking will be cancelled and the professional will be informed.');
});

it.each(['paid', 'refund_pending', 'partially_refunded'] as const)('points %s bookings to refund status', (payment_status) => {
  expect(bookingCancellationMessage({ service_name: 'Tap repair', payment_status }))
    .toContain('Check Refunds after cancellation for updates on any refund.');
});
