import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AdminServiceCatalogLoadError } from './AdminServiceCatalogLoadError';

it('announces a catalog load failure and provides a retry control', () => {
  const html = renderToStaticMarkup(<AdminServiceCatalogLoadError onRetry={vi.fn()} />);
  expect(html).toContain('role="alert"');
  expect(html).toContain('Could not load services and categories.');
  expect(html).toMatch(/<button type="button"[^>]*>\s*Retry\s*<\/button>/);
});
