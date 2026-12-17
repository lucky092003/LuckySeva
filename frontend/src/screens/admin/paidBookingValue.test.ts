import { expect, it } from 'vitest';
import { paidBookingValue } from './paidBookingValue';

it.each(['cash', 'pending', 'failed', 'refunded', 'refund_pending'])(
  'omits %s payment status',
  (payment_status) => {
    expect(paidBookingValue({ status: 'confirmed', payment_status, total_amount: 800 })).toBe(0);
  },
);

it('includes collected payments on non-cancelled bookings', () => {
  expect(paidBookingValue({ status: 'completed', payment_status: 'paid', total_amount: 800 })).toBe(800);
  expect(paidBookingValue({ status: 'cancelled', payment_status: 'paid', total_amount: 800 })).toBe(0);
});

it('subtracts the processed partial refund and keeps the value non-negative', () => {
  const booking = { status: 'completed', payment_status: 'partially_refunded', total_amount: 800 } as const;
  expect(paidBookingValue({ ...booking, refund_amount: 125.5 })).toBe(674.5);
  expect(paidBookingValue({ ...booking, refund_amount: 900 })).toBe(0);
});
