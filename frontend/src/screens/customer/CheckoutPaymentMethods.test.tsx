import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { CheckoutPaymentMethods } from './CheckoutPaymentMethods';

it('gives the selected payment method its own dark surface and readable details', () => {
  const markup = renderToStaticMarkup(
    <CheckoutPaymentMethods method="card" disabled={false} onSelect={() => {}} />,
  );
  const selected = markup.match(/<button[^>]*aria-pressed="true"[^>]*>.*?<\/button>/)?.[0];
  expect(selected).toContain('Credit / Debit card');
  expect(selected).toContain('dark:bg-emerald-950');
  expect(selected).toContain('dark:text-gray-400');
  expect(markup.match(/aria-pressed="true"/g)).toHaveLength(1);
});

it('disables all methods while payment is locked', () => {
  const markup = renderToStaticMarkup(
    <CheckoutPaymentMethods method="cash" disabled onSelect={() => {}} />,
  );
  expect(markup.match(/<button[^>]* disabled=""/g)).toHaveLength(4);
});
