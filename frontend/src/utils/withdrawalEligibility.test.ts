import { expect, it } from 'vitest';
import { canRequestWithdrawal } from './withdrawalEligibility';

it('waits for a verified payout balance and checks for pending withdrawals', () => {
  const ready = { balanceReady: true, hasDestination: true, hasPendingWithdraw: false, sending: false };
  expect(canRequestWithdrawal(500, { ...ready, balanceReady: false })).toBe(false);
  expect(canRequestWithdrawal(500, { ...ready, hasPendingWithdraw: true })).toBe(false);
  expect(canRequestWithdrawal(500, ready)).toBe(true);
});
