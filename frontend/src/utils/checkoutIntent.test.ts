import { describe, expect, it } from 'vitest';
import { checkoutIntent, pendingCheckoutMatches } from './checkoutIntent';

const checkout = {
  customer_phone: 'customer-one',
  customer_name: 'Old Customer Name',
  professional_id: 'provider-one',
  professional_name: 'Old Provider Name',
  service_id: 'service-one',
  service_name: 'Old Service Name',
  scheduled_date: '2030-01-01',
  scheduled_time: '10:00 AM',
  payment_method: 'cash',
  visit_fee: 49,
  base_price: 500,
  priority_fee: 99,
  total_amount: 648,
};

describe('checkout retry identity', () => {
  it('matches a legacy pending checkout after refreshed prices and names', () => {
    const refreshed = {
      ...checkout,
      customer_name: 'New Customer Name',
      professional_name: 'New Provider Name',
      service_name: 'New Service Name',
      base_price: 550,
      priority_fee: 149,
      total_amount: 748,
    };
    const intent = checkoutIntent(refreshed);
    expect(checkoutIntent(checkout)).toBe(intent);
    expect(pendingCheckoutMatches(JSON.stringify(checkout), intent)).toBe(true);
  });

  it.each([
    { customer_phone: 'customer-two' },
    { professional_id: 'provider-two' },
    { service_id: 'service-two' },
    { scheduled_time: '11:00 AM' },
    { visit_fee: 59 },
    { payment_method: 'upi' },
  ])('distinguishes a real checkout change (%o)', (change) => {
    expect(pendingCheckoutMatches(JSON.stringify(checkout), checkoutIntent({ ...checkout, ...change }))).toBe(false);
  });

  it('ignores unreadable persisted intent', () => {
    expect(pendingCheckoutMatches('{invalid', checkoutIntent(checkout))).toBe(false);
  });
});
