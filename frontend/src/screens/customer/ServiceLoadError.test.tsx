import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ServiceLoadError } from './ServiceLoadError';

it('announces a temporary service failure and exposes a retry button', () => {
  const markup = renderToStaticMarkup(<ServiceLoadError unavailable={false} onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load this service.');
  expect(markup).toContain('<button type="button"');
  expect(markup).toContain('>Retry</button>');
});

it('explains that a removed service is unavailable without offering retry', () => {
  const markup = renderToStaticMarkup(<ServiceLoadError unavailable onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('This service is no longer available.');
  expect(markup).not.toContain('<button');
});
