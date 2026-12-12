import { expect, it } from 'vitest';
import { applyProviderProfileSnapshot } from './useProvider';
import type { Professional } from '@/types';

const profile = { id: 'partner-1', accepting_jobs: false, service_area: 'Old area' } as Professional;

it('keeps an availability change confirmed while a location refresh was pending', () => {
  const pendingSnapshot = { ...profile, accepting_jobs: true, service_area: 'New area' };

  expect(applyProviderProfileSnapshot(profile, pendingSnapshot, true)).toEqual({
    ...pendingSnapshot,
    accepting_jobs: false,
  });
});

it('uses availability from a fresh read or from a different provider', () => {
  const freshSnapshot = { ...profile, accepting_jobs: true };
  const otherProvider = { ...freshSnapshot, id: 'partner-2' };

  expect(applyProviderProfileSnapshot(profile, freshSnapshot, false)).toEqual(freshSnapshot);
  expect(applyProviderProfileSnapshot(profile, otherProvider, true)).toEqual(otherProvider);
});
