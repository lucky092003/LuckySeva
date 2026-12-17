import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProviderEarningsScreen } from './ProviderEarningsScreen';

const { useProviderBookings } = vi.hoisted(() => ({ useProviderBookings: vi.fn() }));
vi.mock('@/hooks', () => ({
  useProfessionalWithFallback: () => ({ professional: null }),
  useProviderBookings,
  usePayouts: () => ({ payouts: [], balance: null, loading: true }),
}));
vi.mock('@/context/app-context', () => ({ useApp: () => ({ providerId: 'test' }) }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

describe('earnings chart for the selected period', () => {
  beforeEach(() => vi.useFakeTimers().setSystemTime(new Date(2026, 11, 16, 12)));
  afterEach(() => vi.useRealTimers());

  it('shows an empty state in place of an invented best day', () => {
    useProviderBookings.mockReturnValue({ bookings: [], loading: false, loadFailed: false });
    const markup = renderToStaticMarkup(<ProviderEarningsScreen />);
    expect(markup).toContain('No earnings for this period.');
    expect(markup).not.toContain('earned the most');
    expect(markup).not.toContain('id="earnings-chart-period"');
    expect(markup).toContain('>month</button>');
  });

  it('keeps the chart and best day when a completed job has earnings', () => {
    useProviderBookings.mockReturnValue({
      bookings: [{ id: 'test-booking', status: 'completed', provider_earnings: 420, scheduled_date: '2026-12-16' }],
      loading: false,
      loadFailed: false,
    });
    const markup = renderToStaticMarkup(<ProviderEarningsScreen />);
    expect(markup).toContain('earned the most');
    expect(markup).toContain('id="earnings-chart-period"');
    expect(markup).not.toContain('No earnings for this period.');
  });
});
