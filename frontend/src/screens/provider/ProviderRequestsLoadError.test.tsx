import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ProviderRequestsLoadError } from './ProviderRequestsLoadError';

it('announces a failed partner requests load and offers a retry action', () => {
  const markup = renderToStaticMarkup(<ProviderRequestsLoadError onRetry={vi.fn()} />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load new requests.');
  expect(markup).toContain('<button type="button"');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('No new requests');
});
