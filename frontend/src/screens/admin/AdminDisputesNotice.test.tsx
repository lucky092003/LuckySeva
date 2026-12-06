import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminDisputesNotice } from './AdminScreens';

it('provides a retry when disputes cannot be loaded', () => {
  const markup = renderToStaticMarkup(<AdminDisputesNotice failed onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('No disputes yet.');
});

it('presents an empty queue after a successful empty response', () => {
  const markup = renderToStaticMarkup(<AdminDisputesNotice failed={false} onRetry={vi.fn()} />);
  expect(markup).toContain('No disputes yet.');
  expect(markup).not.toContain('>Retry</button>');
});
