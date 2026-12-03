type WithdrawalState = {
  balanceReady: boolean;
  hasDestination: boolean;
  hasPendingWithdraw: boolean;
  sending: boolean;
};

export function canRequestWithdrawal(amount: number, state: WithdrawalState) {
  return Number.isFinite(amount) && amount > 0 && state.balanceReady
    && state.hasDestination && !state.hasPendingWithdraw && !state.sending;
}
