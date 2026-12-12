import { expect, it } from 'vitest';
import { currentTrackingRoute, routeEndpointKey } from './routing';

const provider = { latitude: 28.61, longitude: 77.2 };
const destination = { latitude: 28.65, longitude: 77.2 };
const result = { path: [provider, destination], distanceKm: 6, durationMin: 22 };
const key = `booking-a|${routeEndpointKey(provider, destination)}`;

it('uses road directions only for the current booking and endpoint buckets', () => {
  const stored = { key, result };
  const jitter = { ...provider, latitude: 28.6102 };
  const moved = { ...provider, latitude: 28.64 };
  const changedDestination = { ...destination, latitude: 28.66 };

  expect(currentTrackingRoute(stored, `booking-a|${routeEndpointKey(jitter, destination)}`)).toBe(result);
  expect(currentTrackingRoute(stored, `booking-a|${routeEndpointKey(moved, destination)}`)).toBeNull();
  expect(currentTrackingRoute(stored, `booking-a|${routeEndpointKey(provider, changedDestination)}`)).toBeNull();
  expect(currentTrackingRoute(stored, `booking-b|${routeEndpointKey(provider, destination)}`)).toBeNull();
  expect(currentTrackingRoute(stored, null)).toBeNull();
});

it('falls back to straight-line guidance when the current route request fails', () => {
  expect(currentTrackingRoute({ key, result: null }, key)).toBeNull();
});
