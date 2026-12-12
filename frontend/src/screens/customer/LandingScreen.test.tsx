import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { LandingScreen } from './LandingScreen';

vi.mock('@/context/app-context', () => ({ useApp: () => ({ navigate: vi.fn() }) }));
vi.mock('@/services/api', () => ({ api: {} }));

it('offers a public PIN code coverage check', () => {
  const markup = renderToStaticMarkup(<LandingScreen />);
  expect(markup).toMatch(/<button[^>]*>Check availability/);
  expect(markup).toContain('Choose a service and check coverage with your PIN code.');
});
