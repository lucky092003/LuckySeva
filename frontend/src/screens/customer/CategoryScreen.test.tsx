import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { CategoryLoadError } from './CategoryScreen';

it('announces a category load failure and offers a keyboard-accessible retry', () => {
  const markup = renderToStaticMarkup(<CategoryLoadError onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load services in this category.');
  expect(markup).toContain('<button type="button"');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('No services yet');
});
