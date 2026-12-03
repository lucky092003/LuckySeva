import { expect, it } from 'vitest';
import { initialCheckoutPaymentMethod } from './checkoutPaymentMethod';

it('preserves the method selected on the booking over a saved preference', () => {
  expect(initialCheckoutPaymentMethod('card', 'cash')).toBe('card');
});

it('uses a supported preference for a booking without a supported method', () => {
  expect(initialCheckoutPaymentMethod(null, 'netbanking')).toBe('netbanking');
  expect(initialCheckoutPaymentMethod('legacy', 'unknown')).toBe('upi');
});
