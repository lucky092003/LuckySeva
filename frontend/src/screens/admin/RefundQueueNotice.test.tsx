import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { RefundQueueNotice } from './RefundQueueNotice';

it('shows an accessible retry after a failed load', () => {
  const markup = renderToStaticMarkup(<RefundQueueNotice failed onRetry={() => {}} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Retry');
  expect(markup).not.toContain('No refunds yet.');
});

it('shows the empty state only after a successful load', () => {
  const markup = renderToStaticMarkup(<RefundQueueNotice failed={false} onRetry={() => {}} />);
  expect(markup).toContain('No refunds yet.');
  expect(markup).not.toContain('Retry');
});
