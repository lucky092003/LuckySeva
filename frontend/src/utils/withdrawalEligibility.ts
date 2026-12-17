type WithdrawalState = {
  balanceReady: boolean;
  hasDestination: boolean;
  hasPendingWithdraw: boolean;
  sending: boolean;
};

export function parseWithdrawalAmount(input: string) {
  const text = input.trim();
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(text)) return NaN;
  const amount = Number(text);
  return Number.isFinite(amount) ? amount : NaN;
}

export function canRequestWithdrawal(amount: number, state: WithdrawalState) {
  return Number.isFinite(amount) && amount > 0 && state.balanceReady
    && state.hasDestination && !state.hasPendingWithdraw && !state.sending;
}
