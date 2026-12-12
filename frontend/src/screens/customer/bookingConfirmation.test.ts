import { expect, it } from 'vitest';
import { getBookingConfirmationState } from './bookingConfirmation';

it('requires a booking response before showing confirmation', () => {
  expect(getBookingConfirmationState(null)).toBe('unavailable');
});

it.each(['failed', 'pending', 'refund_pending', 'refunded'])('withholds confirmation for %s payments', (payment_status) => {
  expect(getBookingConfirmationState({ status: 'confirmed', payment_status })).toBe('unconfirmed');
});

it.each(['cash', 'paid'])('confirms %s bookings that are still active', (payment_status) => {
  expect(getBookingConfirmationState({ status: 'confirmed', payment_status })).toBe('confirmed');
  expect(getBookingConfirmationState({ status: 'cancelled', payment_status })).toBe('cancelled');
});
