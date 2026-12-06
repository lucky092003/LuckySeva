import type { Booking } from '../types';

export const serviceToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

// Stored schedules include both 24-hour values and 12-hour slot labels.
export function timeInputValue(value: string) {
  const match = /^(\d{1,2}):([0-5]\d)(?:\s*(AM|PM))?$/i.exec(value.trim());
  if (!match) return '';
  const hour = Number(match[1]);
  const period = match[3]?.toUpperCase();
  if (period ? hour < 1 || hour > 12 : hour > 23) return '';
  const hours = period ? hour % 12 + (period === 'PM' ? 12 : 0) : hour;
  return String(hours).padStart(2, '0') + ':' + match[2];
}

export function isVisitOverdue(booking: Pick<Booking, 'status' | 'scheduled_date' | 'scheduled_time'>, now = new Date()) {
  if (booking.status !== 'confirmed' && booking.status !== 'assigned') return false;
  const time = timeInputValue(booking.scheduled_time);
  if (!time) return booking.scheduled_date < serviceToday(now);
  return Date.parse(booking.scheduled_date + 'T' + time + ':00+05:30') < now.getTime();
}
