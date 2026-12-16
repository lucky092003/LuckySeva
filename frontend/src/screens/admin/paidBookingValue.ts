import type { Booking } from '@/types';

type BookingPayment = Pick<Booking, 'status' | 'payment_status' | 'total_amount' | 'refund_amount'>;

export function paidBookingValue(booking: BookingPayment): number {
  if (booking.status === 'cancelled') return 0;
  if (booking.payment_status === 'paid') return Number(booking.total_amount) || 0;
  if (booking.payment_status === 'partially_refunded') {
    return Math.max(0, (Number(booking.total_amount) || 0) - (Number(booking.refund_amount) || 0));
  }
  return 0;
}
