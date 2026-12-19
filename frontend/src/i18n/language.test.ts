import { describe, expect, it } from 'vitest';
import { translate } from './language';

describe('LuckySeva translations', () => {
  it('uses English by default and preserves untranslated data', () => {
    expect(translate('en', 'Book a service')).toBe('Book a service');
    expect(translate('hi', 'Vijay Nagar, Indore')).toBe('Vijay Nagar, Indore');
    expect(translate('hi', 'constructor')).toBe('constructor');
  });

  it('interpolates numbers and values without changing them', () => {
    expect(translate('hi', 'OTP digit {number}', { number: 1 })).toBe('OTP अंक 1');
    expect(translate('hi', 'Pay {amount}', { amount: '₹1,200' })).toBe('₹1,200 का भुगतान करें');
    expect(translate('en', 'Pay {amount}', { amount: '₹1,200' })).toBe('Pay ₹1,200');
  });
});
