import type { BookingStatus } from '@/types';

export const bookingStage: Record<BookingStatus, string> = {
  confirmed: 'Finding your professional',
  assigned: 'Professional assigned',
  on_the_way: 'On the way',
  started: 'Service started',
  completed: 'Service completed',
  cancelled: 'Booking cancelled',
};
