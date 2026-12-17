import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { FavouritesScreen } from './FavouritesScreen';

vi.mock('@/hooks', () => ({
  useFavourites: () => ({ favourites: [{ id: 'fixture', name: 'Synthetic partner', skills: ['Plumbing'] }], loading: false }),
  useProfessional: () => ({ professional: null }),
}));
vi.mock('@/context/app-context', () => ({ useApp: () => ({ navigate: vi.fn() }) }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

it('exposes distinct profile and removal buttons for a saved professional', () => {
  const markup = renderToStaticMarkup(<FavouritesScreen />);
  expect(markup).toContain('<button type="button" aria-label="View Synthetic partner&#x27;s profile"');
  expect(markup).toContain('<button type="button" aria-label="Remove Synthetic partner from favourites"');
});
