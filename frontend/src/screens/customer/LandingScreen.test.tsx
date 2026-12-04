import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { LandingScreen } from './LandingScreen';

vi.mock('@/context/app-context', () => ({ useApp: () => ({ navigate: vi.fn() }) }));
vi.mock('@/services/api', () => ({ api: {} }));

it('discloses sign-in before asking customers to check availability', () => {
  const markup = renderToStaticMarkup(<LandingScreen />);
  expect(markup).toMatch(/<button[^>]*>Sign in to check availability/);
  expect(markup).toContain('Sign in to see which services are available at your address.');
});
