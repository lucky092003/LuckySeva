import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { JobOfferAmounts } from './JobOfferAmounts';

const offer = { total_amount: 1000, provider_earnings: 850, payment_method: 'cash', payment_status: 'cash' };
it('shows cash due and derives a missing fee from the recorded earnings', () => {
  const markup = renderToStaticMarkup(<JobOfferAmounts booking={offer} />);
  for (const value of ['₹1,000', '₹150', '₹850']) expect(markup).toContain(value);
});
it('shows zero to collect for prepaid work and preserves a zero fee', () => {
  const markup = renderToStaticMarkup(<JobOfferAmounts booking={{ ...offer, payment_method: 'upi', payment_status: 'paid', platform_fee: 0, provider_earnings: 1000 }} />);
  expect(markup).toMatch(/Collect from customer<\/dt><dd>₹0/);
  expect(markup).toMatch(/Platform fee<\/dt><dd>₹0/);
});
