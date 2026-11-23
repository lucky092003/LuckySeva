export function parseStartingPrice(input: string): number | null {
  const value = input.trim();
  if (!/^\d+$/.test(value)) return null;
  const amount = Number(value);
  return Number.isSafeInteger(amount) ? amount : null;
}
