import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ProviderEarningsScreen, WithdrawalAmount } from './ProviderEarningsScreen';

const { usePayouts } = vi.hoisted(() => ({ usePayouts: vi.fn() }));
vi.mock('@/hooks', () => ({
  useProfessionalWithFallback: () => ({ professional: null }),
  useProviderBookings: () => ({ bookings: [], loading: true }),
  usePayouts,
}));
vi.mock('@/context/app-context', () => ({ useApp: () => ({ providerId: 'test' }) }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

describe('partner earnings balance', () => {
  it('does not show a zero balance when the balance request fails', () => {
    usePayouts.mockReturnValue({ payouts: [], balance: null, loading: false });
    const markup = renderToStaticMarkup(<ProviderEarningsScreen />);
    expect(markup).toContain('role="alert"');
    expect(markup).toContain('Could not load your balance and withdrawals.');
    expect(markup).toMatch(/>\s*Retry balance\s*<\/button>/);
    expect(markup).not.toContain('₹0');
  });

  it('shows a loading status and no financial totals while loading', () => {
    usePayouts.mockReturnValue({ payouts: [], balance: { available: 500, settled: 200 }, loading: true });
    const markup = renderToStaticMarkup(<ProviderEarningsScreen />);
    expect(markup).toContain('role="status"');
    expect(markup).toContain('Loading balance and withdrawals');
    expect(markup).not.toContain('₹500');
    expect(markup).not.toContain('Retry balance');
  });

  it('displays a confirmed zero balance after a successful response', () => {
    usePayouts.mockReturnValue({ payouts: [], balance: { available: 0, onHold: 0, settled: 0 }, loading: false });
    const markup = renderToStaticMarkup(<ProviderEarningsScreen />);
    expect(markup).toContain('₹0');
    expect(markup).not.toContain('Retry balance');
  });
});

describe('partner withdrawal amount', () => {
  it('keeps the draft and disables Full when the balance is unavailable', () => {
    const markup = renderToStaticMarkup(
      <WithdrawalAmount amount="250" available={null} onAmountChange={vi.fn()} />,
    );
    expect(markup).toContain('value="250"');
    expect(markup).toContain('>—</span>');
    expect(markup).not.toContain('₹0');
    expect(markup).toMatch(/<button[^>]*\sdisabled=""[^>]*>\s*Full\s*<\/button>/);
  });

  it('shows a confirmed balance and makes Full available', () => {
    const markup = renderToStaticMarkup(
      <WithdrawalAmount amount="250" available={500} onAmountChange={vi.fn()} />,
    );
    expect(markup).toContain('₹500');
    expect(markup).not.toMatch(/<button[^>]*\sdisabled=""[^>]*>\s*Full\s*<\/button>/);
  });
});
