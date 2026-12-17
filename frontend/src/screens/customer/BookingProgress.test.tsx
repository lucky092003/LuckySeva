import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BookingProgress } from './BookingProgress';

it('renders every stage and identifies the current and completed steps', () => {
  const progress = renderToStaticMarkup(<BookingProgress step={3} />);
  expect(progress).toContain('aria-label="Booking progress"');
  expect(progress.match(/aria-current="step"/g)).toHaveLength(1);
  expect(progress).toMatch(/<li aria-current="step"[^>]*>.*?Address<\/span><\/li>/);
  expect(progress.match(/> completed<\/span>/g)).toHaveLength(2);
  expect(progress).toContain('Professional');
  expect(progress).toContain('Date &amp; Time');
  expect(progress).toContain('Review');
});
