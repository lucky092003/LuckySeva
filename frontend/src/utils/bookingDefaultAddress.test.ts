import { expect, it } from 'vitest';
import type { AddressRow } from '@/types';
import { bookingDefaultAddress } from './bookingDefaultAddress';

const home: AddressRow = {
  id: 'home',
  customer_phone: '9000000000',
  label: 'Home',
  full_address: '12, MG Road, Baner, Pune, Maharashtra, 411045',
  is_default: true,
  latitude: null,
  longitude: null,
};

it('prefills a matching default before the customer picks an address', () => {
  expect(bookingDefaultAddress([home], false, '411045')).toBe(home);
});

it('does not replace an address the customer entered or selected', () => {
  expect(bookingDefaultAddress([home], true, '411045')).toBeUndefined();
});

it('does not prefill an address outside the location selected for coverage', () => {
  expect(bookingDefaultAddress([home], false, '411046')).toBeUndefined();
});
