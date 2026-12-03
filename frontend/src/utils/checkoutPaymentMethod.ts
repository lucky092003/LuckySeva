function supportedMethod(value: string | null | undefined) {
  switch (value) {
    case 'upi':
    case 'card':
    case 'netbanking':
    case 'cash':
      return value;
    default:
      return undefined;
  }
}

export function initialCheckoutPaymentMethod(
  bookingMethod: string | null | undefined,
  savedPreference: string | null,
) {
  return supportedMethod(bookingMethod) ?? supportedMethod(savedPreference) ?? 'upi';
}
