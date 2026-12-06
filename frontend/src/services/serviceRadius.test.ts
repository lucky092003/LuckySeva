import { beforeEach, expect, it, vi } from 'vitest';
import type { Professional } from '../types';
import { api } from './api';
import { saveServiceRadius } from './serviceRadius';

vi.mock('./api', () => ({ api: { provider: { updateMe: vi.fn() } } }));

const updateMe = vi.mocked(api.provider.updateMe);

beforeEach(() => updateMe.mockReset());

it.each(['', '0', '-1', '1.5', '1000', '1e2', '25 km'])('rejects invalid radius %j before writing', async (value) => {
  await expect(saveServiceRadius(value)).rejects.toThrow(RangeError);
  expect(updateMe).not.toHaveBeenCalled();
});

it('keeps a failed save distinguishable and returns the server radius on retry', async () => {
  updateMe.mockRejectedValueOnce(new Error('Unavailable'));
  updateMe.mockResolvedValueOnce({ service_radius_km: 75 } as Professional);

  await expect(saveServiceRadius('75')).rejects.toThrow('Unavailable');
  await expect(saveServiceRadius('75')).resolves.toBe(75);
  expect(updateMe.mock.calls).toEqual([
    [{ service_radius_km: 75 }],
    [{ service_radius_km: 75 }],
  ]);
});
