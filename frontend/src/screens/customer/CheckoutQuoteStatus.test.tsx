import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { CheckoutQuoteStatus } from './CheckoutQuoteStatus';

it('announces a pending quote and only offers retry after failure', () => {
  const onRetry = vi.fn();
  const waiting = renderToStaticMarkup(<CheckoutQuoteStatus failed={false} onRetry={onRetry} />);
  const failed = renderToStaticMarkup(<CheckoutQuoteStatus failed onRetry={onRetry} />);
  expect(waiting).toContain('role="status"');
  expect(waiting).not.toContain('<button');
  expect(failed).toContain('role="alert"');
  expect(failed).toMatch(/<button type="button"[^>]*>\s*Retry total\s*<\/button>/);
});
