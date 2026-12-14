import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { SupportHistoryStatus } from './SupportHistoryStatus';

it('distinguishes loading, failed and signed-out support history', () => {
  const onRetry = vi.fn();
  const loading = renderToStaticMarkup(<SupportHistoryStatus signedIn loading onRetry={onRetry} />);
  const failed = renderToStaticMarkup(<SupportHistoryStatus signedIn loading={false} onRetry={onRetry} />);
  const signedOut = renderToStaticMarkup(<SupportHistoryStatus signedIn={false} loading={false} onRetry={onRetry} />);
  expect(loading).toContain('role="status"');
  expect(loading).not.toContain('Retry ticket history');
  expect(failed).toContain('role="alert"');
  expect(failed).toContain('Retry ticket history');
  expect(signedOut).toContain('Sign in to view your support tickets');
  expect(signedOut).not.toContain('Retry ticket history');
});
