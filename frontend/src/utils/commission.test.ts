import { expect, it } from 'vitest';
import { isValidCommission } from './commission';

it.each(['0', '2.5', '.5', '50'])('accepts commission %s', value => {
  expect(isValidCommission(value)).toBe(true);
});

it.each(['', '-2.5', '50.01', '2.5%', '2..5', '1e1'])('rejects commission %j', value => {
  expect(isValidCommission(value)).toBe(false);
});
