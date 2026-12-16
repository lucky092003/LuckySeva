import { expect, it } from 'vitest';
import { canRequestWithdrawal, parseWithdrawalAmount } from './withdrawalEligibility';

it('waits for a verified payout balance and checks for pending withdrawals', () => {
  const ready = { balanceReady: true, hasDestination: true, hasPendingWithdraw: false, sending: false };
  expect(canRequestWithdrawal(500, { ...ready, balanceReady: false })).toBe(false);
  expect(canRequestWithdrawal(500, { ...ready, hasPendingWithdraw: true })).toBe(false);
  expect(canRequestWithdrawal(500, ready)).toBe(true);
});

it.each([['149.50', 149.5], ['149', 149], ['.50', 0.5], [' 75.2 ', 75.2]])(
  'preserves the currency value of %s', (input, amount) => {
    expect(parseWithdrawalAmount(input)).toBe(amount);
  },
);

it.each(['', '149.501', '-149.50', '149,50', '1e3', '12.3.4'])(
  'rejects an invalid amount without changing its value: %s', (input) => {
    expect(parseWithdrawalAmount(input)).toBeNaN();
  },
);
