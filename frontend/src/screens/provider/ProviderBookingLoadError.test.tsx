import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ProviderBookingLoadError } from './ProviderBookingLoadError';

it('announces failed loads and offers retry', () => {
  const html = renderToStaticMarkup(<ProviderBookingLoadError unavailable={false} onRetry={vi.fn()} onBack={vi.fn()} />);
  expect(html).toContain('role="alert"');
  expect(html).toContain('Could not load booking details');
  expect(html).toContain('>Retry</button>');
});

it('offers a way back when the request is unavailable', () => {
  const html = renderToStaticMarkup(<ProviderBookingLoadError unavailable onRetry={vi.fn()} onBack={vi.fn()} />);
  expect(html).toContain('Request unavailable');
  expect(html).toContain('>Go back</button>');
  expect(html).not.toContain('>Retry</button>');
});
