import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { SearchLoadError, SearchScreen } from './SearchScreen';

it('announces a catalog outage and offers a keyboard-accessible retry button', () => {
  const markup = renderToStaticMarkup(<SearchLoadError onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load the service catalog.');
  expect(markup).toContain('<button type="button"');
  expect(markup).toContain('>Retry</button>');
});

vi.mock('@/context/app-context', () => ({
  useApp: () => ({ screen: { name: 'search', q: 'Appliance Repair' }, navigate: vi.fn(), back: vi.fn() }),
}));

it('restores the search query from navigation and labels the search controls', () => {
  const markup = renderToStaticMarkup(<SearchScreen />);
  expect(markup).toContain('value="Appliance Repair"');
  expect(markup).toContain('aria-label="Clear search"');
  expect(markup).toContain('aria-label="Back"');
  expect(markup).toContain('aria-label="Search services, categories and professionals"');
});
