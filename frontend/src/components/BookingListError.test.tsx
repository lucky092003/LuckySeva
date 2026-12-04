import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsScreen } from '@/screens/customer/MyBookingsScreen';
import { ProviderBookingsScreen } from '@/screens/provider/ProviderBookingsScreen';

const { useBookings, useProviderBookings } = vi.hoisted(() => ({
  useBookings: vi.fn(),
  useProviderBookings: vi.fn(),
}));
vi.mock('@/hooks', () => ({
  useBookings,
  useProviderBookings,
  useProfessionalWithFallback: () => ({ professional: null }),
}));
vi.mock('@/context/app-context', () => ({
  useApp: () => ({ navigate: vi.fn(), providerId: null, customer: null }),
}));
vi.mock('@/services/api', () => ({ api: {} }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

describe.each([
  ['customer', MyBookingsScreen, useBookings, 'No upcoming bookings'],
  ['partner', ProviderBookingsScreen, useProviderBookings, 'No upcoming bookings'],
] as const)('%s booking list', (_, Screen, mockBookings, emptyMessage) => {
  beforeEach(() => {
    mockBookings.mockReset();
  });

  it('shows a retry action when booking retrieval fails', () => {
    mockBookings.mockReturnValue({ bookings: [], loading: false, loadFailed: true, reload: vi.fn() });
    const markup = renderToStaticMarkup(<Screen />);
    expect(markup).toContain('role="alert"');
    expect(markup).toContain('Could not load your bookings.');
    expect(markup).toContain('Retry</button>');
    expect(markup).not.toContain(emptyMessage);
  });

  it('shows the empty state after a successful response with no bookings', () => {
    mockBookings.mockReturnValue({ bookings: [], loading: false, loadFailed: false, reload: vi.fn() });
    const markup = renderToStaticMarkup(<Screen />);
    expect(markup).toContain(emptyMessage);
    expect(markup).not.toContain('Could not load your bookings.');
  });
});
