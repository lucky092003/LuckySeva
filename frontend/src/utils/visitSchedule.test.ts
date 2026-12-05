import { expect, it } from 'vitest';
import { isVisitOverdue, timeInputValue } from './visitSchedule';

it('uses the service slot in India for an unstarted visit', () => {
  const booking = { status: 'assigned' as const, scheduled_date: '2026-12-04', scheduled_time: '02:30 PM' };
  expect(isVisitOverdue(booking, new Date('2026-12-04T08:59:00Z'))).toBe(false);
  expect(isVisitOverdue(booking, new Date('2026-12-04T09:01:00Z'))).toBe(true);
  expect(isVisitOverdue({ ...booking, status: 'completed' }, new Date('2026-12-05T00:00:00Z'))).toBe(false);
});
it('normalizes stored slot formats for a native time input', () => {
  expect(timeInputValue('12:00 AM')).toBe('00:00');
  expect(timeInputValue('12:00 PM')).toBe('12:00');
  expect(timeInputValue('16:00')).toBe('16:00');
});
