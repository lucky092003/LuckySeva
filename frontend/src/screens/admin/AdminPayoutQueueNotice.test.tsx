import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { AdminPayoutQueueNotice } from './AdminPayoutQueueNotice';

it('reports a failed payout queue load with retry', () => {
  const markup = renderToStaticMarkup(<AdminPayoutQueueNotice failed onRetry={() => {}} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Retry</button>');
  expect(markup).not.toContain('No payouts yet.');
});

it('reserves the empty message for a successful load', () => {
  const markup = renderToStaticMarkup(<AdminPayoutQueueNotice failed={false} onRetry={() => {}} />);
  expect(markup).toContain('No payouts yet.');
  expect(markup).not.toContain('Retry</button>');
});
