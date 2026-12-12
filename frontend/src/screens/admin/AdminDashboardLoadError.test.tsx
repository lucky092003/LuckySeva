import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminDashboardLoadError } from './AdminDashboardLoadError';

it('announces an unavailable dashboard and provides a retry action', () => {
  const markup = renderToStaticMarkup(<AdminDashboardLoadError onRetry={vi.fn()} />);

  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Booking and provider figures are temporarily unavailable.');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('>Export');
});
