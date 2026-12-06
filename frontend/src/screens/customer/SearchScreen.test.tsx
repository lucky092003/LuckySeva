import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { SearchLoadError } from './SearchScreen';

it('announces a catalog outage and offers a keyboard-accessible retry button', () => {
  const markup = renderToStaticMarkup(<SearchLoadError onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load the service catalog.');
  expect(markup).toContain('<button type="button"');
  expect(markup).toContain('>Retry</button>');
});
