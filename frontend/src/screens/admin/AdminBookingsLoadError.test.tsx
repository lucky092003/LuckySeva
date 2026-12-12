import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminBookingsLoadError } from './AdminBookingsLoadError';

it('announces an outage and offers a keyboard-accessible retry button', () => {
  const html = renderToStaticMarkup(<AdminBookingsLoadError onRetry={vi.fn()} />);
  expect(html).toContain('role="alert"');
  expect(html).toContain('Could not load bookings.');
  expect(html).toContain('<button type="button"');
  expect(html).toContain('>Retry</button>');
});
