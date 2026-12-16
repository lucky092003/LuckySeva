import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { FavouritesScreen } from './FavouritesScreen';

const useFavourites = vi.hoisted(() => vi.fn());
vi.mock('@/hooks', () => ({ useFavourites, useProfessional: () => ({}) }));
vi.mock('@/context/app-context', () => ({ useApp: () => ({ navigate: vi.fn() }) }));
vi.mock('@/components/PhoneShell', () => ({ TopBar: () => null }));

it('offers retry instead of an empty list when favourites fail to load', () => {
  useFavourites.mockReturnValue({ favourites: [], loading: false, loadFailed: true, reload: vi.fn() });
  const markup = renderToStaticMarkup(<FavouritesScreen />);
  expect(markup).toContain('role="alert"');
  expect(markup).toContain('Could not load favourites');
  expect(markup).toContain('>Retry</button>');
  expect(markup).not.toContain('No favourites yet');
});

it('shows the empty state after a successful empty response', () => {
  useFavourites.mockReturnValue({ favourites: [], loading: false, loadFailed: false });
  const markup = renderToStaticMarkup(<FavouritesScreen />);
  expect(markup).toContain('No favourites yet');
  expect(markup).not.toContain('>Retry</button>');
});

it('names the removal control and gives it a 44px touch target', () => {
  useFavourites.mockReturnValue({
    favourites: [{ id: 'p1', name: 'Sample Partner', skills: [], starting_price: 100 }],
    loading: false,
    loadFailed: false,
  });
  const markup = renderToStaticMarkup(<FavouritesScreen />);
  expect(markup).toMatch(/<button[^>]*aria-label="Remove Sample Partner from favourites"[^>]*h-11 w-11/);
});
