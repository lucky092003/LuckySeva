import { expect, it } from 'vitest';
import { parseStartingPrice } from './startingPrice';

it.each(['149.501', '149..50', '-149', '1e3', '₹149', '', '9007199254740992'])(
  'rejects invalid starting price %j', value => {
    expect(parseStartingPrice(value)).toBeNull();
  },
);

it('preserves rupees and paise including zero', () => {
  expect(parseStartingPrice('149')).toBe(149);
  expect(parseStartingPrice('149.50')).toBe(149.5);
  expect(parseStartingPrice(String(149.5))).toBe(149.5);
  expect(parseStartingPrice('0')).toBe(0);
});
