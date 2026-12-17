import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { trackBookingPoll } from './trackBookingPoll';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('refreshes the booking while the location feed is still pending', async () => {
  const location = vi.fn(() => new Promise(() => {}));
  const booking = vi.fn().mockResolvedValueOnce('on_the_way').mockResolvedValueOnce('completed');
  const updateBooking = vi.fn(({ value }) => value !== 'completed');
  const stopBooking = trackBookingPoll(booking, updateBooking, 8000);
  const stopLocation = trackBookingPoll(location, () => true, 8000);
  await vi.advanceTimersByTimeAsync(16000);
  expect(updateBooking.mock.calls.map(([result]) => result.value)).toEqual(['on_the_way', 'completed']);
  expect(location).toHaveBeenCalledTimes(1);
  expect(booking).toHaveBeenCalledTimes(2);
  stopBooking();
  stopLocation();
});

it('ignores an in-flight result when the screen or feed closes', async () => {
  let resolve!: (value: string) => void;
  const request = vi.fn(() => new Promise<string>((done) => { resolve = done; }));
  const update = vi.fn(() => true);
  const stop = trackBookingPoll(request, update, 8000);
  stop();
  resolve('late result');
  await vi.advanceTimersByTimeAsync(16000);
  expect(update).not.toHaveBeenCalled();
  expect(request).toHaveBeenCalledTimes(1);
});

it('allows the caller to stop after an initial request failure', async () => {
  const error = new Error('Unavailable');
  const request = vi.fn().mockRejectedValue(error);
  const update = vi.fn(() => false);
  const stop = trackBookingPoll(request, update, 8000);
  await vi.advanceTimersByTimeAsync(16000);
  expect(update).toHaveBeenCalledWith({ error });
  expect(request).toHaveBeenCalledTimes(1);
  stop();
});
