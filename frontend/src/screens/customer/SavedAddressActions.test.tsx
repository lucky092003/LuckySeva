import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SavedAddressActions } from './SavedAddressActions';

const address = { label: 'Work', is_default: false };
const onAction = () => {};

it.each([
  ['remove', 'Could not remove Work. Please try again.'],
  ['set-default', 'Could not set Work as your default address. Please try again.'],
] as const)('announces a failed %s and keeps its control available', (failure, message) => {
  const markup = renderToStaticMarkup(
    <SavedAddressActions address={address} pending={false} onAction={onAction} failure={failure} />,
  );
  expect(markup).toMatch(/<p role="alert"[^>]*>/);
  expect(markup).toContain(message);
  expect(markup).toContain('aria-label="Set as default for Work" aria-disabled="false"');
  expect(markup).toContain('aria-label="Remove Work" aria-disabled="false"');
});

it('disables the actions while an address change is pending', () => {
  const markup = renderToStaticMarkup(
    <SavedAddressActions address={address} pending onAction={onAction} />,
  );
  expect(markup).toContain('aria-label="Set as default for Work" aria-disabled="true"');
  expect(markup).toContain('aria-label="Remove Work" aria-disabled="true"');
  expect(markup).not.toContain('role="alert"');
});
