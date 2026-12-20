import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { AdminBookingFilters } from './AdminBookingFilters';

it('announces only the active status and gives every filter a touch target', () => {
  const markup = renderToStaticMarkup(<AdminBookingFilters selected="on_the_way" onChange={() => {}} />);

  expect(markup).toContain('role="group" aria-label="Booking status"');
  expect(markup.match(/aria-pressed="true"/g)).toHaveLength(1);
  expect(markup.match(/aria-pressed="false"/g)).toHaveLength(6);
  expect(markup.match(/min-h-11 min-w-11/g)).toHaveLength(7);
  expect(markup).toMatch(/<button[^>]+aria-pressed="true"[^>]*>on the way<\/button>/);
});
