import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PayoutAccountNotice } from './PayoutAccountNotice';

it('offers retry and announces a failed payout account lookup', () => {
  const markup = renderToStaticMarkup(<PayoutAccountNotice failed onRetry={() => {}} onAdd={() => {}} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Retry</button>');
  expect(markup).not.toContain('Add payout details');
});

it('shows setup instructions when the lookup succeeds without a destination', () => {
  const markup = renderToStaticMarkup(<PayoutAccountNotice failed={false} onRetry={() => {}} onAdd={() => {}} />);
  expect(markup).toContain('Add payout details');
  expect(markup).not.toContain('Retry</button>');
});
