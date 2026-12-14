import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ReviewRating } from './ReviewRating';

it('announces the rating group and preserves five distinct choices', () => {
  const html = renderToStaticMarkup(<ReviewRating rating={3} onChange={vi.fn()} />);
  expect(html).toContain('role="group" aria-label="How was the service?"');
  for (let rating = 1; rating <= 5; rating += 1) {
    expect(html).toContain(`aria-label="Rate ${rating} out of 5" aria-pressed="${rating === 3}"`);
  }
  expect(html).toContain('>Okay</p>');
});
