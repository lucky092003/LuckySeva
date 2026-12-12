import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { EarningsHistoryError } from './EarningsHistoryError';

it('announces an unavailable earnings history and offers retry', () => {
  const markup = renderToStaticMarkup(<EarningsHistoryError onRetry={vi.fn()} />);

  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load completed jobs and earnings.');
  expect(markup).toContain('>Retry earnings history</button>');
});
