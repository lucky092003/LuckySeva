import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { TopBar } from './PhoneShell';

vi.mock('../context/app-context', () => ({ useApp: () => ({ back: () => {} }) }));
vi.mock('../utils/native', () => ({ isNative: false }));

it('gives the icon-only back button an accessible name', () => {
  expect(renderToStaticMarkup(<TopBar title="Payment" />)).toContain('aria-label="Go back"');
});

it('omits back navigation when requested', () => {
  expect(renderToStaticMarkup(<TopBar title="Home" showBack={false} />)).not.toContain('aria-label="Go back"');
});
