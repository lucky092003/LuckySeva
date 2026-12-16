import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ProviderBookingFilters } from './ProviderBookingFilters';

it('exposes the active booking status and keeps every filter a touch-sized button', () => {
  const html = renderToStaticMarkup(<ProviderBookingFilters selected="cancelled" onChange={() => {}} />);
  expect(html).toContain('role="group" aria-label="Booking status"');
  expect(html.match(/<button type="button"/g)).toHaveLength(4);
  expect(html.match(/class="min-h-11/g)).toHaveLength(4);
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(html).toMatch(/aria-pressed="true"[^>]*>Cancelled<\/button>/);
});
