import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { RefundsScreen } from './RefundsScreen';

const refundState = vi.hoisted(() => ({ refunds: [], loading: false, loadFailed: false, reload: vi.fn() }));
vi.mock('@/hooks', () => ({ useRefunds: () => refundState }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

it('shows an actionable error when refund history fails to load', () => {
  refundState.loadFailed = true;
  const markup = renderToStaticMarkup(<RefundsScreen />);
  expect(markup).toContain('Could not load your refunds.');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('No refunds yet');
});

it('shows the empty state when refund history loads successfully', () => {
  refundState.loadFailed = false;
  const markup = renderToStaticMarkup(<RefundsScreen />);
  expect(markup).toContain('No refunds yet');
  expect(markup).not.toContain('Could not load your refunds.');
});
