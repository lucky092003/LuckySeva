import type { Booking } from '@/types';

export function bookingCancellationMessage(booking: Pick<Booking, 'service_name' | 'payment_status' | 'professional_id'>) {
  const notification = booking.professional_id ? ' The professional will be informed.' : '';
  const cancellation = `Your ${booking.service_name} booking will be cancelled.${notification}`;

  if (['paid', 'refund_pending', 'partially_refunded'].includes(booking.payment_status)) {
    return `${cancellation} Check Refunds after cancellation for updates on any refund.`;
  }

  return cancellation;
}
