import type { Booking } from '@/types';

export function getBookingConfirmationState(booking: Pick<Booking, 'status' | 'payment_status'> | null) {
  if (!booking) return 'unavailable';
  if (booking.status === 'cancelled') return 'cancelled';
  if (booking.payment_status === 'cash' || booking.payment_status === 'paid') return 'confirmed';
  return 'unconfirmed';
}
