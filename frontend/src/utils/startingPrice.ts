export function parseStartingPrice(input: string): number | null {
  const value = input.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null;
  const [rupees, paise = ''] = value.split('.');
  const cents = Number(rupees + paise.padEnd(2, '0'));
  const amount = cents / 100;
  return Number.isSafeInteger(cents) && Math.round(amount * 100) === cents ? amount : null;
}
