// Booking prices and display names are resolved on the server, outside its
// request fingerprint. Keep the customer phone to scope pending browser state.
const DISPLAY_FIELDS = new Set(['base_price', 'priority_fee', 'total_amount', 'customer_name', 'professional_name', 'service_name']);

export function checkoutIntent(checkout: unknown) {
  return JSON.stringify(checkout, (key, value) => DISPLAY_FIELDS.has(key) ? undefined : value);
}

export function pendingCheckoutMatches(savedIntent: unknown, intent: string) {
  // Normalize entries persisted by older releases.
  if (typeof savedIntent !== 'string') return false;
  try {
    return checkoutIntent(JSON.parse(savedIntent)) === intent;
  } catch {
    return false;
  }
}
