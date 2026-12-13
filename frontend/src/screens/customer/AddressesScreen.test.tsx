import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SavedAddressList } from './AddressesScreen';

describe('saved customer address list', () => {
  it('announces a failed load and offers Retry without showing an empty list', () => {
    const markup = renderToStaticMarkup(
      <SavedAddressList status="failed" hasAddresses={false} onRetry={() => {}}>
        <div>Address rows</div>
      </SavedAddressList>,
    );
    expect(markup).toContain('role="alert"');
    expect(markup).toContain('Could not load your saved addresses.');
    expect(markup).toMatch(/>\s*Retry\s*<\/button>/);
    expect(markup).not.toContain('No saved addresses yet');
  });

  it('shows the empty state only after a successful empty response', () => {
    const markup = renderToStaticMarkup(
      <SavedAddressList status="loaded" hasAddresses={false} onRetry={() => {}}>
        <div>Address rows</div>
      </SavedAddressList>,
    );
    expect(markup).toContain('No saved addresses yet');
    expect(markup).not.toContain('Address rows');
    expect(markup).not.toContain('Retry</button>');
  });
});
